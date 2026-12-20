local M={}
local directions={forward=AniDir.FORWARD,reverse=AniDir.REVERSE,pingpong=AniDir.PING_PONG,backpong=AniDir.PING_PONG_REVERSE}
local function describe(t)
  local dir="forward"
  for k,v in pairs(directions) do if t.aniDir==v then dir=k end end
  return {name=t.name,first=t.fromFrame.frameNumber,last=t.toFrame.frameNumber,direction=dir}
end
local function tag(s,name)
  local found
  for _,t in ipairs(s.tags) do
    if t.name==name then assert(not found,"Ambiguous tag"); found=t end
  end
  return found
end
local function frame(s,i) return assert(s.frames[i],"Unknown frame") end
function M.info(s)
  local out={tags={},durations={},count=#s.frames}
  for i,f in ipairs(s.frames) do out.durations[i]=math.floor(f.duration*1000+0.5) end
  for i,t in ipairs(s.tags) do out.tags[i]=describe(t) end
  return out
end
local function visit(list,fn)
  for _,l in ipairs(list) do
    assert(l.isEditable,"Locked layer")
    if l.isGroup then visit(l.layers,fn) else fn(l) end
  end
end
-- Move content and duration through a spare frame. Tags keep their slots.
local function move(s,src,dst)
  frame(s,src);frame(s,dst)
  if src==dst then return end
  local d=src<dst and 1 or -1
  local ms=timing.get(s.frames[src])
  local tmp=s:newEmptyFrame().frameNumber
  visit(s.layers,function(l)
    assert(not l.isBackground and l.isImage and not l.isTilemap,"Move needs ordinary layers")
    local function relocate(a,b)
      local c=l:cel(a)
      if c then c.frameNumber=b end
    end
    relocate(src,tmp)
    for i=src,dst-d,d do relocate(i+d,i) end
    relocate(tmp,dst)
  end)
  for i=src,dst-d,d do timing.set(s.frames[i],timing.get(s.frames[i+d])) end
  timing.set(s.frames[dst],ms)
  s:deleteFrame(tmp)
end
local function paint(s,o,colors,drawing,layers)
  local l=layers.resolve(s,o.layer,true)
  assert(l.isImage and not l.isTilemap and not l.isBackground,"Expected ordinary layer")
  local f=frame(s,o.frame)
  local c=l:cel(f)
  local img=Image(s.spec)
  if c then
    for _,other in ipairs(l.cels) do
      assert(other.frameNumber==o.frame or other.image.id~=c.image.id,"Unlink the cel first")
    end
    local b=c.bounds
    assert(b.x>=0 and b.y>=0 and b.x+b.width<=s.width and b.y+b.height<=s.height,"Cel beyond canvas")
    img:drawImage(c.image,c.position,255,BlendMode.SRC)
  end
  local old=img:clone()
  drawing.apply(img,o,colors)
  local n=0
  for px in img:pixels() do if px()~=old:getPixel(px.x,px.y) then n=n+1 end end
  if n>0 then
    if c then c.image=img; c.position=Point(0,0)
    else s:newCel(l,f,img,Point(0,0)) end
  end
  return n
end
local function link(s,o,layers)
  local l=layers.resolve(s,o.layer,true)
  assert(l.isImage and not l.isBackground and not l.isTilemap,"Expected image layer")
  local first=assert(l:cel(frame(s,o.first)),"Missing cel")
  local indices={}
  for i=o.first,o.last do
    local c=assert(l:cel(frame(s,i)),"Missing cel")
    assert(c.image:isEqual(first.image) and c.position==first.position and c.opacity==first.opacity and c.data==first.data,"Link requires equal cels")
    indices[#indices+1]=i
  end
  assert(#indices>=2,"Select at least two frames")
  app.layer=l;app.frame=o.first
  app.range.layers={l}
  app.range.frames=indices
  assert(#app.range.frames==#indices and #app.range.layers==1 and app.range.layers[1]==l,"Open Timeline and select one layer")
  for _,f in ipairs(app.range.frames) do assert(f.frameNumber>=o.first and f.frameNumber<=o.last,"Unexpected range") end
  if o.type=="link" then app.command.LinkCels() else app.command.UnlinkCel() end
  app.range:clear()
  local ids={}
  for _,i in ipairs(indices) do
    local id=l:cel(i).image.id
    if o.type=="link" then assert(id==l:cel(o.first).image.id,"Link failed")
    else assert(not ids[id],"Unlink failed");ids[id]=true end
  end
end
function M.apply(s,p,drawing,layers)
  assert(s.selection.isEmpty,"Clear canvas selection before timeline operations")
  local n,area=0,0
  app.transaction("Studio timeline",function()
    layers.apply(s,p.layerOps)
    for _,o in ipairs(p.operations) do
      if o.type=="append" or o.type=="duplicate" then
        visit(s.layers,function()end)
        local count=o.count or 1
        assert(#s.frames+count<=512 and s.width*s.height*(#s.frames+count)<=16777216,"Timeline limit")
        if o.type=="duplicate" then s:newFrame(frame(s,o.frame))
        else for i=1,count do s:newEmptyFrame() end end
      elseif o.type=="delete" then
        visit(s.layers,function()end)
        assert(#s.frames>1,"Cannot delete last frame")
        s:deleteFrame(frame(s,o.frame))
      elseif o.type=="move" then move(s,o.frame,o.to)
      elseif o.type=="duration" then timing.set(frame(s,o.frame),o.ms)
      elseif o.type=="untag" then s:deleteTag(assert(tag(s,o.name),"Unknown tag"))
      elseif o.type=="tag" then
        assert(o.first<=o.last and o.last<=#s.frames,"Invalid tag range")
        local t=tag(s,o.name)
        if not t then t=s:newTag(o.first,o.last);t.name=o.name
        else
          if o.first>t.toFrame.frameNumber then t.toFrame=frame(s,o.last) end
          t.fromFrame=frame(s,o.first);t.toFrame=frame(s,o.last)
        end
        t.aniDir=directions[o.direction]
      elseif o.type=="link" or o.type=="unlink" then link(s,o,layers)
      elseif o.type=="patch" then
        area=area+s.width*s.height
        assert(area<=16777216,"Split large timeline edits")
        n=n+paint(s,o,p.colors,drawing,layers)
        assert(n<=p.maxPixels,"Timeline pixel budget exceeded")
      else error("Unknown timeline command") end
    end
    if p.focus then frame(s,p.focus) end
  end)
  if p.focus then app.frame=p.focus end
  app.refresh()
  return n
end
function M.read(s,p,layers)
  local t
  if p.tag then t=describe(assert(tag(s,p.tag),"Unknown tag"))
  else t={first=1,last=#s.frames,direction="forward"} end
  assert((t.last-t.first+1)*s.width*s.height<=524288 and t.last-t.first<128,"Choose a shorter tag")
  local layer=p.track and layers.resolve(s,p.track,false)
  if layer then assert(layer.isImage and not layer.isTilemap,"Expected image layer") end
  local frames={}
  for i=t.first,t.last do
    local img=Image(s.spec)
    if layer then
      local c=layer:cel(i)
      if c then img:drawImage(c.image,c.position,255,BlendMode.SRC) end
    else img:drawSprite(s,i) end
    frames[#frames+1]={number=i,ms=math.floor(s.frames[i].duration*1000+0.5),
      rgba=img.bytes:gsub(".",function(c) return string.format("%02x",string.byte(c)) end)}
  end
  return {width=s.width,height=s.height,clip=t,frames=frames}
end
return M
