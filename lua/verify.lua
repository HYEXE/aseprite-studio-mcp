-- Snapshot plain values before closing the document. Compare the actual reopened file.
local function capture(s)
  local result={s.width,s.height,#s.frames,#s.tags}
  local function add(...) for _,v in ipairs({...}) do result[#result+1]=v end end
  add(#s.palettes)
  for j=1,#s.palettes do
    local pal=s.palettes[j]
    add(#pal)
    for i=0,#pal-1 do
      local c=pal:getColor(i)
      add(c.red,c.green,c.blue,c.alpha)
    end
  end
  for _,frame in ipairs(s.frames) do add(math.floor(frame.duration*1000+0.5)) end
  for _,t in ipairs(s.tags) do add(t.name,t.fromFrame.frameNumber,t.toFrame.frameNumber) end
  local refs,bytes={},0
  local function walk(layers)
    add(#layers)
    for _,l in ipairs(layers) do
      add(l.name,l.isGroup,l.isVisible,l.isEditable,l.data)
      if l.isGroup then walk(l.layers)
      else
        add(l.opacity,tostring(l.blendMode),#l.cels)
        for _,c in ipairs(l.cels) do
          local img=c.image
          refs[img.id]=refs[img.id] or #result+1
          bytes=bytes+img.width*img.height*4
          assert(bytes<=134217728,"Verification limit exceeded")
          add(c.frameNumber,c.opacity,c.zIndex,c.data,c.position.x,c.position.y,
              img.width,img.height,refs[img.id],img.bytes)
        end
      end
    end
  end
  walk(s.layers)
  return result
end
return function(s,path)
  local expected=capture(s)
  s:saveAs(path)
  s:close()
  local saved=assert(app.open(path),"Failed to reopen saved candidate")
  local actual=capture(saved)
  assert(#expected==#actual,"Document structure changed on save")
  for i,value in ipairs(expected) do
    assert(value==actual[i],"Document changed on save at field "..i)
  end
  return saved
end
