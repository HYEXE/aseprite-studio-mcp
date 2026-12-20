-- Rasterize into an isolated RGB image. All writes use replacement semantics.
local M={}
local pc=app.pixelColor
local function rgba(hex)
  local function byte(i) return tonumber(hex:sub(i,i+1),16) end
  return pc.rgba(byte(2),byte(4),byte(6),byte(8) or 255)
end

function M.read(img,p)
  assert(p.x+p.width<=img.width and p.y+p.height<=img.height,"Read outside canvas")
  local rows={}
  for y=p.y,p.y+p.height-1 do
    local row={}
    for x=p.x,p.x+p.width-1 do
      local c=img:getPixel(x,y)
      row[#row+1]=string.format("#%02X%02X%02X%02X",pc.rgbaR(c),pc.rgbaG(c),pc.rgbaB(c),pc.rgbaA(c))
    end
    rows[#rows+1]=row
  end
  return rows
end

local function line(a,b,put)
  local x,y=a.x,a.y
  local dx,dy=math.abs(b.x-x),-math.abs(b.y-y)
  local sx,sy=x<b.x and 1 or -1,y<b.y and 1 or -1
  local err=dx+dy
  while true do
    put(x,y)
    if x==b.x and y==b.y then break end
    local e=2*err
    if e>=dy then err=err+dy; x=x+sx end
    if e<=dx then err=err+dx; y=y+sy end
  end
end

local function polygon(points,filled,put)
  local low,high=points[1].y,points[1].y
  for i,a in ipairs(points) do
    low,high=math.min(low,a.y),math.max(high,a.y)
    line(a,points[i%#points+1],put)
  end
  if not filled then return end
  for y=low,high do
    local xs={}
    for i,a in ipairs(points) do
      local b=points[i%#points+1]
      if (a.y>y)~=(b.y>y) then xs[#xs+1]=a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y) end
    end
    table.sort(xs)
    for i=1,#xs,2 do
      for x=math.ceil(xs[i]),math.floor(xs[i+1]) do put(x,y) end
    end
  end
end

local function fill(img,x,y,c)
  local w,h=img.width,img.height
  local old=img:getPixel(x,y)
  if old==c then return end
  local stack={}
  local function visit(i,j)
    if i>=0 and j>=0 and i<w and j<h and img:getPixel(i,j)==old then
      img:drawPixel(i,j,c)
      stack[#stack+1]=j*w+i
    end
  end
  visit(x,y)
  while #stack>0 do
    local n=table.remove(stack)
    local i,j=n%w,n//w
    visit(i-1,j); visit(i+1,j); visit(i,j-1); visit(i,j+1)
  end
end

function M.apply(img,a,colors)
  local kind=a.type
  local c=a.color and rgba(a.color)
  local function check(x,y)
    assert(x>=0 and y>=0 and x<img.width and y<img.height,"Patch outside canvas")
  end
  local function put(x,y)
    check(x,y)
    img:drawPixel(x,y,c)
  end
  if a.x then
    check(a.x,a.y)
    if a.width then check(a.x+a.width-1,a.y+a.height-1) end
  end
  if kind=="remap" then
    local map={}
    for _,entry in ipairs(a.map) do
      local source=rgba(entry.from)
      assert(not map[source],"Duplicate source color")
      map[source]=rgba(entry.to)
    end
    for pixel in img:pixels() do
      local replacement=map[pixel()]
      if replacement then pixel(replacement) end
    end
  elseif a.rows then
    local cache={["_"]=0}
    for j=1,a.height or #a.rows do
      local row=a.rows[(j-1)%#a.rows+1]
      local width=a.width or #row
      check(a.x+width-1,a.y+j-1)
      for i=1,width do
        local at=(i-1)%#row+1
        local key=row:sub(at,at)
        if key~="." then
          if not cache[key] then cache[key]=rgba(assert(colors[key],"Missing color "..key)) end
          c=cache[key]
          put(a.x+i-1,a.y+j-1)
        end
      end
    end
  elseif kind=="line" or kind=="brush" then
    local points=a.points or {a.from,a.to}
    local function stamp(x,y)
      local start=-(a.size//2)
      for j=start,start+a.size-1 do
        for i=start,start+a.size-1 do put(x+i,y+j) end
      end
    end
    stamp(points[1].x,points[1].y)
    for i=2,#points do line(points[i-1],points[i],stamp) end
  elseif kind=="polygon" then polygon(a.points,a.filled,put)
  elseif kind=="fill" then fill(img,a.x,a.y,c)
  elseif kind=="replace" then
    local from=rgba(a.from)
    for pixel in img:pixels() do if pixel()==from then pixel(c) end end
  else
    local w,h=a.width,a.height
    local function inside(x,y)
      if x<0 or y<0 or x>=w or y>=h then return false end
      return kind=="rectangle" or ((2*x+1-w)/w)^2+((2*y+1-h)/h)^2<=1
    end
    for y=0,h-1 do
      for x=0,w-1 do
        if inside(x,y) and (a.filled or not (inside(x-1,y) and inside(x+1,y) and inside(x,y-1) and inside(x,y+1))) then
          put(a.x+x,a.y+y)
        end
      end
    end
  end
end
return M
