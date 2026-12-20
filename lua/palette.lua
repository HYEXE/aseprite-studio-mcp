local M={}
function M.read(s)
  assert(#s.palettes==1,"Expected one RGB palette")
  local pal=s.palettes[1]
  local out={}
  for i=0,#pal-1 do
    local c=pal:getColor(i)
    out[i+1]=string.format("#%02X%02X%02X%02X",c.red,c.green,c.blue,c.alpha)
  end
  return out
end

function M.set(s,entries)
  assert(#s.palettes==1,"Cannot replace multiple palettes")
  local pal=Palette(#entries)
  for i,hex in ipairs(entries) do
    local function byte(j) return tonumber(hex:sub(j,j+1),16) end
    pal:setColor(i-1,Color{r=byte(2),g=byte(4),b=byte(6),a=byte(8) or 255})
  end
  s:setPalette(pal)
  local actual=M.read(s)
  assert(#actual==#entries,"Palette size changed")
  for i,hex in ipairs(entries) do
    assert(actual[i]==hex:upper()..(#hex==7 and "FF" or ""),"Palette color changed")
  end
end
-- Batch-created RGB sprites have an implicit black placeholder palette.
-- Materialize an explicit palette before taking the save verification snapshot.
function M.derive(s,targets)
  local entries={"#00000000"}
  local seen={}
  local pc=app.pixelColor
  for _,t in ipairs(targets) do
    for pixel in t.img:pixels() do
      local c=pixel()
      if not seen[c] and pc.rgbaA(c)>0 then
        if #entries==256 then M.set(s,entries); return true end
        seen[c]=true
        entries[#entries+1]=string.format("#%02X%02X%02X%02X",pc.rgbaR(c),pc.rgbaG(c),pc.rgbaB(c),pc.rgbaA(c))
      end
    end
  end
  M.set(s,entries)
  return false
end
return M
