local file=assert(io.open(app.params.input,"rb"))
local p=json.decode(file:read("*a"))
file:close()
if p.op=="status" then
  print("RESULT "..json.encode{version=tostring(app.version),apiVersion=app.apiVersion,backend="batch",
    pixelAccess=type(Image(1,1).getPixel)=="function",ui=app.isUIAvailable})
  return
end
local dir=app.params.modules
local timing=dofile(app.fs.joinPath(dir,"timing.lua"))
local drawing=dofile(app.fs.joinPath(dir,"drawing.lua"))
local layers=dofile(app.fs.joinPath(dir,"layers.lua"))
local verify=dofile(app.fs.joinPath(dir,"verify.lua"))
local palette=dofile(app.fs.joinPath(dir,"palette.lua"))
local strokes={}
for _,op in ipairs(p.patches or {}) do strokes[#strokes+1]=op end
for _,op in ipairs(p.draw or {}) do strokes[#strokes+1]=op end
local s
if p.source then
  s = assert(app.open(p.source), "Open failed")
else
  s = Sprite(p.width,p.height,ColorMode.RGB)
  s.layers[1].name = p.base
end
assert(s.width*s.height*#s.frames <= 16777216, "Sprite too large")
if p.op=="game_map" then
  local world=dofile(app.fs.joinPath(dir,"world.lua"))
  local folder=p.exportAs and app.fs.filePath(app.params.input)
  local report=world.inspect(s,p,folder)
  if folder then dofile(app.fs.joinPath(dir,"assets.lua"))(s,p,report,folder) end
  print("RESULT "..json.encode{world=report})
  return
end
if p.op=="motion" then
  assert(s.colorMode==ColorMode.RGB,"Expected RGB")
  local timeline=dofile(app.fs.joinPath(dir,"timeline.lua"))
  print("RESULT "..json.encode{motion=timeline.read(s,p,layers)})
  return
end
if p.op=="analyze" or p.op=="inspect_region" or p.op=="compare_images" then
  local analyze=dofile(app.fs.joinPath(dir,"analysis.lua"))
  print("RESULT "..json.encode(analyze(s,p,layers,palette)))
  return
end
local previousPalette,derivedTruncated
if p.palette then
  assert(s.colorMode==ColorMode.RGB,"Expected RGB")
  previousPalette=palette.read(s)
  palette.set(s,p.palette)
end
local w,h=s.width,s.height
local originalFrames=#s.frames
assert(w*h*(originalFrames+(p.append or 0))<=16777216,"Too many frames")
local total=0
local function checkGuard(d)
  total=total+d.changedPixels
  if not p.guard or not d.bounds then return end
  local guard=p.guard
  if guard.maxPixels then assert(total<=guard.maxPixels,"Pixel budget exceeded") end
  if guard.frames then
    local valid=false
    for _,frame in ipairs(guard.frames) do if frame==d.frame then valid=true end end
    assert(valid,"Changed pixels outside allowed frames")
  end
  local r,b=guard.region,d.bounds
  if r then
    assert(b.x>=r.x and b.y>=r.y and b.x+b.width<=r.x+r.width and b.y+b.height<=r.y+r.height,
           "Changed pixels outside allowed region")
  end
end
local function composite(i)
  local img=Image(w,h)
  if s.frames[i] then img:drawSprite(s,i) end
  return img
end

local function diff(a,b)
  local count,x0,y0,x1,y1=0,w,h,-1,-1
  for pixel in a:pixels() do
    local x,y=pixel.x,pixel.y
    if pixel()~=b:getPixel(x,y) then
      count=count+1
      x0,y0=math.min(x0,x),math.min(y0,y)
      x1,y1=math.max(x1,x),math.max(y1,y)
    end
  end
  local result={changedPixels=count}
  if count>0 then result.bounds={x=x0,y=y0,width=x1-x0+1,height=y1-y0+1} end
  return result
end

local function flatten(layers,path,visible,editable,list,refs)
  for i,l in ipairs(layers) do
    local nextPath={table.unpack(path)}
    table.insert(nextPath,i)
    local item={path=nextPath,name=l.name,group=l.isGroup,
      visible=visible and l.isVisible,editable=editable and l.isEditable}
    table.insert(list,item)
    if l.isGroup then
      flatten(l.layers,nextPath,item.visible,item.editable,list,refs)
    else
      if p.inspect and p.details then item.cels={} end
      for _,c in ipairs(l.cels) do
        local id=c.image.id
        refs[id]=(refs[id] or 0)+1
        if item.cels then
          table.insert(item.cels,{frame=c.frameNumber,imageId=id,opacity=c.opacity,zIndex=c.zIndex,
            x=c.position.x,y=c.position.y,width=c.image.width,height=c.image.height})
        end
      end
    end
  end
end

local before,celChanges,shared={},{},{}
local function ms(frame) return math.floor(frame.duration*1000+0.5) end
local function remember(i)
  if not before[i] then
    assert(i<=originalFrames+(p.append or 0),"Unknown frame")
    before[i]={image=composite(i),ms=s.frames[i] and ms(s.frames[i]) or 0}
  end
end
if p.review then
  assert(s.frames[p.frame],"Review requires an existing frame")
  assert(w*h<=1048576,"Review limited to 1M pixels per frame")
  remember(p.frame)
  if p.layerOps then for i=1,originalFrames do remember(i) end end
  for _,patch in ipairs(strokes) do remember(patch.frame) end
  for _,t in ipairs(p.timing or {}) do remember(t.frame) end
  for i=1,p.append or 0 do remember(originalFrames+i) end
end
if p.output or p.review then
  assert(s.colorMode == ColorMode.RGB, "Editing requires RGB")
  for _,name in ipairs(p.layers or {}) do
    local layer = s:newLayer()
    layer.name = name
  end
  for i=1,p.append or 0 do s:newEmptyFrame() end
  assert(s.width*s.height*#s.frames <= 16777216, "Too many frames")
  for _,t in ipairs(p.timing or {}) do
    timing.set(assert(s.frames[t.frame],"Unknown frame"),t.ms)
  end
  for _,t in ipairs(p.tags or {}) do
    assert(t.first<=t.last and t.last<=#s.frames,"Invalid tag range")
    s:newTag(t.first,t.last).name=t.name
  end
  layers.apply(s,p.layerOps)
  flatten(s.layers,{},true,true,{},shared)
  local targets,order={},{}
  local budget=0
  for _,patch in ipairs(strokes) do
    local path=type(patch.layer)=="number" and {patch.layer} or patch.layer
    local key=table.concat(path,"/")..":"..patch.frame
    local target=targets[key]
    if not target then
      budget=budget+w*h
      assert(budget<=16777216,"Split patches across fewer cels")
      local parent,visible=s,true
      for _,i in ipairs(path) do
        parent=assert(parent.layers and parent.layers[i],"Unknown layer path")
        assert(parent.isEditable,"Locked layer or group")
        visible=visible and parent.isVisible
      end
      local layer=parent
      assert(layer.isImage and not layer.isTilemap and not layer.isBackground,"Expected transparent image layer")
      local frame=assert(s.frames[patch.frame],"Unknown frame")
      local old=layer:cel(frame)
      local img=Image(s.spec)
      if old then
        assert(shared[old.image.id]==1,"Linked cel: shared image editing is disabled")
        assert(old.position.x>=0 and old.position.y>=0 and old.bounds.x+old.bounds.width<=w and old.bounds.y+old.bounds.height<=h,"Cel extends outside canvas")
        img:drawImage(old.image,old.position,255,BlendMode.SRC)
      end
      target={path=path,visible=visible,old=old,layer=layer,frame=frame,img=img,original=img:clone()}
      targets[key]=target
      table.insert(order,target)
    end
    drawing.apply(target.img,patch,p.colors)
  end
  for _,t in ipairs(order) do
    local d=diff(t.original,t.img)
    d.path,d.frame,d.visible={table.unpack(t.path)},t.frame.frameNumber,t.visible
    checkGuard(d)
    table.insert(celChanges,d)
    if d.changedPixels>0 then
      if t.old then
        local b,c=t.old.bounds,d.bounds
        local x,y=math.min(b.x,c.x),math.min(b.y,c.y)
        local right=math.max(b.x+b.width,c.x+c.width)
        local bottom=math.max(b.y+b.height,c.y+c.height)
        t.old.image=Image(t.img,Rectangle(x,y,right-x,bottom-y))
        t.old.position=Point(x,y)
      else
        s:newCel(t.layer,t.frame,t.img,Point(0,0))
      end
    end
  end
  if p.op=="create" and not p.palette then derivedTruncated=palette.derive(s,order) end
  if p.output then s=verify(s,p.output) end
end
local info={width=s.width,height=s.height,frames=#s.frames,layers={},ms={},tags={},version=tostring(app.version)}
for i,l in ipairs(s.layers) do info.layers[i]={index=i,name=l.name,group=l.isGroup,visible=l.isVisible} end
for i,f in ipairs(s.frames) do info.ms[i]=math.floor(f.duration*1000+0.5) end
for i,t in ipairs(s.tags) do info.tags[i]={name=t.name,first=t.fromFrame.frameNumber,last=t.toFrame.frameNumber} end
if p.output or p.review then info.changedCelPixels=total end
if p.output then info.verified=true end
if derivedTruncated~=nil then info.derivedPaletteTruncated=derivedTruncated end
if p.palette then
  info.palette=palette.read(s)
  if p.review then info.previousPalette=previousPalette end
end
if p.op=="read_pixels" then
  assert(s.colorMode==ColorMode.RGB,"Reading pixels requires RGB")
  local frame=assert(s.frames[p.frame],"Unknown frame")
  local img=Image(s.spec)
  if p.layer then
    local layer=layers.resolve(s,p.layer,false)
    assert(layer.isImage and not layer.isTilemap,"Expected image layer")
    local cel=layer:cel(frame)
    if cel then img:drawImage(cel.image,cel.position,255,BlendMode.SRC) end
  else img=composite(p.frame) end
  info.rows=drawing.read(img,p)
end
if p.inspect or p.layerOps then
  info.tree={}
  local counts={}
  flatten(s.layers,{},true,true,info.tree,counts)
  for _,item in ipairs(info.tree) do
    for _,cel in ipairs(item.cels or {}) do cel.shared=counts[cel.imageId]>1 end
  end
  info.apiVersion=app.apiVersion
end
if p.review then
  info.frameChanges={}
  info.celChanges=celChanges
  info.addedTags={}
  for _,tag in ipairs(p.tags or {}) do table.insert(info.addedTags,{first=tag.first,last=tag.last,name=tag.name}) end
  info.addedLayers={table.unpack(p.layers or {})}
  local after
  for i=1,#s.frames do
    if before[i] then
      local rendered=composite(i)
      local d=diff(before[i].image,rendered)
      d.frame=i
      if i==p.frame then info.review=d; after=rendered end
      table.insert(info.frameChanges,{frame=i,changedPixels=d.changedPixels,bounds=d.bounds,
        beforeMs=before[i].ms,afterMs=ms(s.frames[i]),added=i>originalFrames})
    end
  end
  local pair=Image(w*2,h)
  pair:drawImage(before[p.frame].image,Point(0,0))
  pair:drawImage(after,Point(w,0))
  local scale=math.max(1,math.min(16,math.floor(512/math.max(w,h))))
  if scale>1 then pair:resize{width=w*2*scale,height=h*scale} end
  pair:saveAs(p.png)
elseif p.png then
  local n=p.sheet and #s.frames or 1
  local cols=math.min(p.columns,n)
  local w,h=s.width*cols,s.height*math.ceil(n/cols)
  assert(w*p.scale<=8192 and h*p.scale<=8192 and w*h*p.scale^2<=16777216,"Reduce scale or columns")
  local img=Image(w,h)
  for i=1,n do
    local frame=p.sheet and i or p.frame
    assert(s.frames[frame],"Unknown frame")
    img:drawSprite(s,frame,Point(((i-1)%cols)*s.width,math.floor((i-1)/cols)*s.height))
  end
  if p.scale>1 then img:resize{width=w*p.scale,height=h*p.scale} end
  img:saveAs(p.png)
end
print("RESULT "..json.encode(info))
