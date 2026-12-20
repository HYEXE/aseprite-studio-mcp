local root=app.params.root
local function sprite()
  local s=Sprite(16,16)
  local l=s.layers[1]
  l.name="Gem"
  local c=l:cel(1)
  local img=Image(5,5)
  img:clear(app.pixelColor.rgba(95,181,202,255))
  c.image=img
  c.position=Point(6,7)
  c.data="first"
  local hidden=s:newLayer()
  hidden.name="Guide"
  hidden.isVisible=false
  s:newEmptyFrame()
  local marker=Image(2,2)
  marker:clear(app.pixelColor.rgba(35,32,94,255))
  s:newCel(hidden,2,marker,Point(1,1))
  s.frames[2].duration=0.180
  s:newTag(1,2).name="Hold"
  return s
end
if app.params.init then
 sprite():saveAs(app.fs.joinPath(root,"fixture.aseprite"))
 return
end
local function check(path)
 local s=assert(app.open(path))
 local img=Image(16,16)
 img:drawSprite(s,1)
 local mismatch=0
 for p in img:pixels() do
   local color=0
   if p.x>=6 and p.x<11 and p.y>=7 and p.y<12 then color=app.pixelColor.rgba(95,181,202,255) end
   if p.x==8 and p.y==9 then color=app.pixelColor.rgba(255,204,68,255) end
   if p()~=color then mismatch=mismatch+1 end
 end
 local c=s.layers[1]:cel(1)
 local h=s.layers[2]:cel(2)
 local data=#s.layers==2 and #s.frames==2 and s.width==16 and s.height==16
   and #s.tags==1 and s.tags[1].name=="Hold" and s.tags[1].fromFrame.frameNumber==1 and s.tags[1].toFrame.frameNumber==2
   and s.layers[1].name=="Gem" and s.layers[2].name=="Guide" and not s.layers[2].isVisible
   and h.position==Point(1,1) and h.image.width==2 and h.image.height==2 and h.image:getPixel(0,0)==app.pixelColor.rgba(35,32,94,255)
   and math.floor(s.frames[2].duration*1000+0.5)==180 and c.data=="first" and c.position==Point(6,7) and c.image.width==5 and c.image.height==5
 local bounds={c.position.x,c.position.y,c.image.width,c.image.height}
 local kept=c.data=="first"
 s:close()
 return {mismatch=mismatch,metadata=data,bounds=bounds,kept=kept}
end
for _,file in ipairs(app.fs.listFiles(root)) do
 local name=app.fs.fileName(file)
 if name:match("^result%-%d+%.aseprite$") then
  local ok,r=pcall(check,app.fs.joinPath(root,name))
  if not ok then print("FAILED "..name.." "..tostring(r)) end
  if ok then r.file=name;print("CHECK "..json.encode(r)) end
 end
end
