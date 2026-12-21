-- Reconstruct a single-layer RGB sprite from integer-scaled Live contact sheets.
local function path(name) return app.fs.joinPath(app.params.dir,name) end
local input=assert(io.open(path("result.json"),"rb"))
local report=json.decode(input:read("*a"))
input:close()
local timing=dofile(app.params.timing)
local s=Sprite(24,24,ColorMode.RGB)
s.layers[1].name="Mochi"
local colors,seen={},{}
for _,name in ipairs({"Idle","Walk"}) do
  local sheet=Image{fromFile=path(name..".png")}
  local scale=sheet.width//96
  assert(scale>0 and sheet.width==96*scale)
  local clip=report[name].clip
  for frame=clip.first,clip.last do
    if frame>1 then s:newEmptyFrame() end
    timing.set(s.frames[frame],report.timeline.durations[frame])
    local image=Image(s.spec)
    local i=frame-clip.first
    for pixel in image:pixels() do
      local c=sheet:getPixel(((i%4)*24+pixel.x)*scale,((i//4)*24+pixel.y)*scale)
      pixel(c)
      if not seen[c] then seen[c]=true;colors[#colors+1]=c end
    end
    if frame==1 then s.layers[1]:cel(1).image=image
    else s:newCel(s.layers[1],frame,image,Point(0,0)) end
  end
end
-- Aseprite extends the trailing tag when a new frame is appended. Tag only after all frames exist.
for _,name in ipairs({"Idle","Walk"}) do
  local clip=report[name].clip
  s:newTag(clip.first,clip.last).name=name
end
local palette=Palette(#colors)
for i,c in ipairs(colors) do palette:setColor(i-1,Color(c)) end
s:setPalette(palette)
s:saveAs(path("Mochi.aseprite"))
s:close()
