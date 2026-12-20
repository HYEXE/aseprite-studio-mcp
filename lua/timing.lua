-- Aseprite 1.3 truncates some float seconds (notably 1.001) to integer ms.
-- Assign the middle of the requested millisecond, then check the editor's value.
local M={}
function M.get(f) return math.floor(f.duration*1000+0.5) end
function M.set(f,ms)
  f.duration=ms/1000
  if M.get(f)~=ms then f.duration=(ms+0.5)/1000 end
  assert(M.get(f)==ms,"Aseprite could not represent requested frame duration")
end
return M
