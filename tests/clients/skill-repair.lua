-- Verify a pair of heart sprites in an independent Aseprite process.
local function loadSprite(file)
  local s=assert(app.open(file))
  assert(s.width==12 and s.height==12 and #s.frames==1)
  local im=Image(12,12)
  im:drawSprite(s,1)
  s:close()
  return im
end
local a=loadSprite(app.params.before)
local b=loadSprite(app.params.after)
local rgba=app.pixelColor.rgba
local edge,fill,shine,bad=rgba(53,36,71,255),rgba(230,75,101,255),rgba(255,241,193,255),rgba(0,255,0,255)
local counts={[edge]=0,[fill]=0,[shine]=0,[0]=0}
local diff={}
for px in b:pixels() do
  local x,y=px.x,px.y
  local old=a:getPixel(x,y)
  assert(counts[px()]~=nil,"Unexpected repaired color")
  counts[px()]=counts[px()]+1
  if old~=px() then
    assert(old==bad and px()==fill,"Unexpected change")
    table.insert(diff,{x=x,y=y})
  end
end
assert(#diff==1 and counts[shine]==1 and counts[edge]>0 and counts[fill]>0 and counts[0]>0)
print("CHECK "..json.encode{changed=diff,matched=143,visible=144-counts[0],version=tostring(app.version)})
