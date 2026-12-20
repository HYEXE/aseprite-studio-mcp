-- Run with Aseprite -b --script-param root=<folder> --script tests/verify-village.lua
local base=app.params.root
local kit=app.fs.joinPath(base,"VillageKit")
local function load(name)
  local file=assert(io.open(app.fs.joinPath(kit,name),"rb"))
  local data=json.decode(file:read("*a"))
  file:close()
  return data
end
local function open(name) return assert(app.open(app.fs.joinPath(kit,name))) end
local function png(name)
  local s=open(name)
  local out=Image(s.width,s.height)
  out:drawSprite(s,1)
  return out
end
local map,route=load("map.tmj"),load("route.json")
local native=assert(app.open(app.fs.joinPath(base,"Pip-Orchard-Village.aseprite")))
local gif=open("scene.gif")
assert(#gif.frames==124 and #native.frames==124 and #native.tilesets==2)
local bg=Image(native.width,native.height)
local sz=map.tilewidth
for i,layer in ipairs(map.layers) do
  local ts=map.tilesets[i]
  local sheet=png(ts.image)
  for j,gid in ipairs(layer.data) do
    if gid~=0 then
      local n=gid-ts.firstgid
      local tile=Image(sheet,Rectangle(n%ts.columns*sz,n//ts.columns*sz,sz,sz))
      bg:drawImage(tile,Point((j-1)%map.width*sz,(j-1)//map.width*sz))
    end
  end
end
local actor=png(route.sprites.image)
local duration=0
for i,f in ipairs(native.frames) do
  local actual=Image(native.width,native.height)
  actual:drawSprite(native,i)
  local step=route.route[i]
  local r=route.sprites.rects[step.pose]
  local img=bg:clone()
  img:drawImage(Image(actor,Rectangle(r.x,r.y,r.width,r.height)),Point(step.left,step.top))
  assert(img:isEqual(actual),"Reconstructed atlas differs at "..i)
  local ms=math.floor(f.duration*1000+0.5)
  duration=duration+ms
  assert(ms==step.ms and ms==math.floor(gif.frames[i].duration*1000+0.5))
  local g=Image(gif.width,gif.height)
  g:drawSprite(gif,i)
  actual:resize(g.width,g.height)
  assert(actual:isEqual(g),"GIF differs at "..i)
end
print("MATCH: "..#native.frames.." frames / "..duration.." ms / native, atlas + path and GIF")
