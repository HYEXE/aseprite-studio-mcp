-- Read back an already-created fixture outside the MCP process.
local s=assert(app.open(app.params.file),"Missing AgyStar.aseprite")
assert(s.width==8 and s.height==8 and #s.frames==1 and #s.layers==1)
local img=Image(8,8)
img:drawSprite(s,1)
local ink=app.pixelColor.rgba(40,174,145,255)
local count=0
for px in img:pixels() do
  local marked=math.abs(px.x-3)+math.abs(px.y-3)<=1
  assert(px()==(marked and ink or 0),"Unexpected RGBA at "..px.x..","..px.y)
  if marked then count=count+1 end
end
assert(count==5)
print("CHECK "..json.encode{width=s.width,height=s.height,visible=count,transparent=64-count,matched=64,version=tostring(app.version)})
