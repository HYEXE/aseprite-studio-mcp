local pc=app.pixelColor
local function raster(s,p,layers,r)
  assert(s.colorMode==ColorMode.RGB,"Analysis requires RGB")
  local f=assert(s.frames[p.frame],"Unknown frame")
  local img=Image(r.width,r.height)
  if p.layer then
    local l=layers.resolve(s,p.layer,false)
    assert(l.isImage and not l.isTilemap,"Expected image layer")
    local c=l:cel(f)
    if c then img:drawImage(c.image,Point(c.position.x-r.x,c.position.y-r.y),255,BlendMode.SRC) end
  else
    img:drawSprite(s,p.frame,Point(-r.x,-r.y))
  end
  return img
end

local function dump(img,name)
  local f=assert(io.open(app.fs.joinPath(app.fs.filePath(app.params.input),name),"wb"))
  assert(f:write(img.bytes))
  assert(f:close())
end

return function(s,p,layers,palette)
  local r=p.region or {x=0,y=0,width=s.width,height=s.height}
  local w,h=r.width,r.height
  assert(w*h<=1048576 and r.x+w<=s.width and r.y+h<=s.height,"Region exceeds canvas or 1M pixels")
  local a=raster(s,p,layers,r)
  dump(a,"before.rgba")
  local colors=palette.read(s)
  local colorCount=0
  if p.other then
    local other=assert(app.open(p.other),"Comparison failed")
    assert(s.width==other.width and s.height==other.height,"Different canvas sizes")
    local b=raster(other,p,layers,r)
    colors=palette.read(other)
    dump(b,"after.rgba")
    local strip=Image(w*3,h)
    strip:drawImage(a,Point(0,0))
    strip:drawImage(b,Point(w,0))
    for pixel in a:pixels() do
      local x,y=pixel.x,pixel.y
      if pixel()~=b:getPixel(x,y) then strip:drawPixel(w*2+x,y,pc.rgba(255,65,107,255)) end
    end
    local scale=math.max(1,math.min(16,math.floor(384/math.max(w,h))))
    strip:resize(w*3*scale,h*scale)
    strip:saveAs(p.png)
  elseif p.png then
    local scale=p.scale
    assert(w*scale<=2048 and h*scale<=2048,"Reduce region or scale")
    local seen={}
    for pixel in a:pixels() do
      local c=pixel()
      if pc.rgbaA(c)>0 and not seen[c] then seen[c]=true; colorCount=colorCount+1 end
      if colorCount>62 then break end
    end
    a:resize(w*scale,h*scale)
    local grid=pc.rgba(112,131,151,180)
    for x=scale-1,a.width-1,scale do for y=0,a.height-1 do a:drawPixel(x,y,grid) end end
    for y=scale-1,a.height-1,scale do for x=0,a.width-1 do a:drawPixel(x,y,grid) end end
    a:saveAs(p.png)
  end
  return {width=w,height=h,x=r.x,y=r.y,palette=colors,colorCount=colorCount}
end
