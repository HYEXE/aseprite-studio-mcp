-- Independent, untimed Aseprite reader for benchmark output.
local file=assert(io.open(app.params.manifest,"rb"))
local jobs=json.decode(file:read("*a"))
file:close()
for _,job in ipairs(jobs) do
  local ok,err=pcall(function()
    local s=assert(app.open(job.path))
    local raw=assert(io.open(job.path..".rgba","wb"))
    local durations={}
    for i,f in ipairs(s.frames) do
      local img=Image(s.width,s.height)
      img:drawSprite(s,i)
      assert(raw:write(img.bytes))
      durations[i]=math.floor(f.duration*1000+0.5)
    end
    raw:close()
    print("SCORE "..json.encode({key=job.key,w=s.width,h=s.height,ms=durations}))
    s:close()
  end)
  if not ok then print("FAILED "..job.key.." "..tostring(err)) end
end
