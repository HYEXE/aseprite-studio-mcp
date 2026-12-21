-- Bundled with the shared drawing and palette modules at build time.
local studioVersion="0.9.0-beta.5"
local timer,base,busy
local session=tostring(os.time())..'-'..tostring(math.random(10000000,99999999))
local revision=0
local watching,listener,agentUndo,agentRedo
local function changed()
  revision=revision+1
  agentUndo=nil
  agentRedo=nil
end
local function track()
  local s=app.sprite
  if s~=watching then
    if watching and listener then pcall(function() watching.events:off(listener) end) end
    watching=s
    changed()
    if s then listener=s.events:on('change',changed) end
  end
end
local function path(l)
  local result={}
  while l and l~=app.sprite do
    table.insert(result,1,l.stackIndex)
    l=l.parent
  end
  return result
end
local function same(a,b)
  if #a~=#b then return false end
  for i=1,#a do if a[i]~=b[i] then return false end end
  return true
end
local function state()
  track()
  local s=app.sprite
  local result={studioVersion=studioVersion,session=session,ui=app.isUIAvailable,version=tostring(app.version),apiVersion=app.apiVersion,tabs={}}
  for _,tab in ipairs(app.sprites) do
    table.insert(result.tabs,{id=tab.id,title=app.fs.fileName(tab.filename),unsaved=app.fs.filePath(tab.filename)==""})
  end
  if s then
    result.timeline=timeline.info(s)
    local f=app.frame.frameNumber
    local l=app.layer
    local selection=s.selection
    local b=selection.bounds
    result.active={id=s.id,width=s.width,height=s.height,frame=f,layer=path(l),name=l.name,
      revision=revision,selection={empty=selection.isEmpty,x=b.x,y=b.y,width=b.width,height=b.height}}
  end
  return result
end
local function raster(s,raw)
  local img=Image(s.spec)
  if raw then
    assert(app.layer.isImage and not app.layer.isTilemap,"Select an image layer")
    local c=app.layer:cel(app.frame)
    if c then img:drawImage(c.image,c.position,255,BlendMode.SRC) end
  else img:drawSprite(s,app.frame.frameNumber) end
  return img
end
local function apply(s,p)
  local layer=app.layer
  assert(layer.isImage and not layer.isTilemap and not layer.isBackground,"Select an ordinary image layer")
  local parent=layer
  while parent~=s do
    assert(parent.isEditable,"Locked layer or group")
    parent=parent.parent
  end
  local cel=layer:cel(app.frame)
  if cel then
    for _,other in ipairs(layer.cels) do
      assert(other.frameNumber==cel.frameNumber or other.image.id~=cel.image.id,"Linked cel")
    end
    local b=cel.bounds
    assert(b.x>=0 and b.y>=0 and b.x+b.width<=s.width and b.y+b.height<=s.height,"Cel extends beyond canvas")
  end
  local original=raster(s,true)
  local img=original:clone()
  local current=path(layer)
  for _,list in ipairs({p.patches or {},p.draw or {}}) do
    for _,op in ipairs(list) do
      local dest=type(op.layer)=="number" and {op.layer} or op.layer
      assert(op.frame==app.frame.frameNumber and same(current,dest),"Target is not the active cel")
      drawing.apply(img,op,p.colors or {})
    end
  end
  local sel=s.selection
  local clipped=not sel.isEmpty
  local count=0
  for pixel in img:pixels() do
    local x,y=pixel.x,pixel.y
    if pixel()~=original:getPixel(x,y) then
      assert(not clipped or sel:contains(x,y),"Edit extends outside selection")
      count=count+1
    end
  end
  assert(count<=p.maxPixels,"Pixel budget exceeded")
  if count>0 then
    app.transaction("Studio pixel edit",function()
      if cel then
        local b=cel.bounds
        local x,y,right,bottom=b.x,b.y,b.x+b.width,b.y+b.height
        for pixel in img:pixels() do
          if pixel()~=original:getPixel(pixel.x,pixel.y) then
            x,y=math.min(x,pixel.x),math.min(y,pixel.y)
            right,bottom=math.max(right,pixel.x+1),math.max(bottom,pixel.y+1)
          end
        end
        cel.image=Image(img,Rectangle(x,y,right-x,bottom-y))
        cel.position=Point(x,y)
      else s:newCel(layer,app.frame,img,Point(0,0)) end
    end)
    changed()
    agentUndo=revision
    app.refresh()
  end
  local result=state()
  result.changedPixels=count
  return result
end
local function dispatch(p)
  if p.op=="live_status" then return state() end
  assert(p.serverVersion==studioVersion,"Live version mismatch. Update server and extension together.")
  assert(p.session==session,"Session changed")
  if p.op=="live_create" then
    local s=Sprite(p.width,p.height,ColorMode.RGB)
    s.layers[1].name=p.base
    if p.palette then palette.set(s,p.palette) end
    app.refresh()
    return state()
  end
  local s=assert(app.sprite,"No active document")
  local a=state().active
  assert(a.id==p.id and a.revision==p.revision and a.frame==p.frame and same(a.layer,p.layer),"Stale document or active cel")
  assert(s.colorMode==ColorMode.RGB and s.width*s.height<=262144,"Requires RGB up to 262144 pixels")
  if p.op=="live_map" then
    local result=state()
    result.world=world.inspect(s,p)
    return result
  elseif p.op=="live_tiles" or p.op=="live_actor" then
    local change
    if p.op=="live_tiles" then
      change=world.tiles(s,p.request,drawing,p.colors)
    else change=world.actor(s,p,drawing) end
    changed()
    app.refresh()
    local result=state()
    result.change=change
    return result
  elseif p.op=="live_timeline" then
    local count=timeline.apply(s,p,drawing,layers)
    changed()
    local result=state()
    result.changedPixels=count
    return result
  elseif p.op=="live_motion" then
    local result=state()
    result.motion=timeline.read(s,p,layers)
    return result
  elseif p.op=="live_analyze" then
    local img=raster(s,p.raw)
    local result=state()
    result.palette=palette.read(s)
    result.rgba=img.bytes:gsub(".",function(c) return string.format("%02x",string.byte(c)) end)
    return result
  elseif p.op=="live_edit" then return apply(s,p)
  elseif p.op=="live_history" then
    local undo=p.action=="undo"
    assert((undo and agentUndo==revision) or (not undo and agentRedo==revision),"No matching Studio history")
    if undo then app.undo() else app.redo() end
    changed()
    if undo then agentRedo=revision else agentUndo=revision end
    app.refresh()
    return state()
  end
  error("Unknown live operation")
end
local last,awake
local function poll()
  if awake and os.time()>awake then timer.interval=0.12;awake=nil end
  local request=app.fs.joinPath(base,"request.json")
  if not app.fs.isFile(request) then return end
  local file=io.open(request,"rb")
  if not file then return end
  local text=file:read("*a")
  file:close()
  local req=json.decode(text)
  if not req or not req.key or req.key==last or os.time()>req.untilTime then return end
  -- Other open editor instances share this mailbox. Only the target replies.
  if req.session and req.session~=session then return end
  last=req.key
  if not awake then timer.interval=0.025 end
  awake=os.time()+2
  local ok,data=pcall(dispatch,req)
  local reply=json.encode{key=last,ok=ok,result=ok and data or tostring(data)}
  local f=assert(io.open(app.fs.joinPath(base,"response.json"),"wb"))
  f:write(reply); f:close()
end
function init(plugin)
  if not app.isUIAvailable then return end
  base=app.fs.joinPath(app.fs.userConfigPath,"studio-live")
  timer=Timer{interval=0.12,ontick=function()
    if busy then return end
    busy=true
    local ok,err=pcall(poll)
    busy=false
    if not ok then timer:stop();app.alert("Studio Live stopped. "..tostring(err)) end
  end}
  plugin:newCommand{id="StudioLiveToggle",title="Studio Live: Start / Stop",group="file_scripts",onclick=function()
    if timer.isRunning then timer:stop(); changed();app.alert("Studio Live stopped")
    else timer:start();app.alert("Studio Live started") end
  end}
  timer:start()
end
function exit(plugin)
  if timer then timer:stop() end
end
