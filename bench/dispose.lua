-- Only for an otherwise empty test GUI. The harness signals each fixture by ID.
local dir=app.params.bench
assert(dir and #app.sprites==0,"Use a fresh benchmark instance")
local timer
timer=Timer{interval=0.05,ontick=function()
  local s=app.sprite
  if s and #app.sprites==1 and s.layers[1].name=="Bench08" and
    app.fs.isFile(app.fs.joinPath(dir,"done-"..s.id)) then s:close() end
end}
timer:start()
