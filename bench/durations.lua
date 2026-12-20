-- Check every representable duration with actual editor getters and setters.
local timing=dofile(app.params.module)
local s=Sprite(1,1)
local f=s.frames[1]
local old,miss=0,0
for n=1,65535 do
  f.duration=n/1000
  if timing.get(f)~=n then old=old+1 end
  timing.set(f,n)
  if timing.get(f)~=n then miss=miss+1 end
end
print("TIMING "..json.encode{tested=65535,baseline=old,corrected=miss})
assert(miss==0)
