-- Batch-only exports. Files are staged inside the job until inspection succeeds.
return function(s,p,world,dir)
  assert(s.colorMode==ColorMode.RGB,"RGB maps only")
  local join=app.fs.joinPath
  if p.gifScale then
    assert(#s.frames*s.width*s.height*p.gifScale^2<=32000000,"Reduce GIF scale")
    local out=assert(io.open(join(dir,"scene.rgba"),"wb"))
    for _,f in ipairs(s.frames) do
      local image=Image(s.spec)
      image:drawSprite(s,f.frameNumber)
      assert(out:write(image.bytes))
    end
    assert(out:close())
  end
  if not p.actor then return end
  local layer=s.layers[p.actor]
  local poses,lookup={},{}
  local w,h=0,0
  for i,entry in ipairs(world.route) do
    local cel=layer:cel(i)
    if cel then
      local img=cel.image
      assert(img.width*img.height<=262144,"Actor too large")
      local key=img.width..","..img.height..":"..img.bytes
      if not lookup[key] then
        poses[#poses+1]=img
        lookup[key]=#poses
      end
      entry.pose=lookup[key]
      entry.left=cel.position.x
      entry.top=cel.position.y
      w,h=math.max(w,img.width),math.max(h,img.height)
      assert(w*h*#poses<=4194304,"Reduce actor atlas size")
    end
  end
  if #poses>0 then
    local cols=math.min(8,#poses)
    local sheet=Image(cols*w,math.ceil(#poses/cols)*h)
    world.sprites={name=layer.name,image="actor.png",pivot={x=p.anchor.x,y=p.anchor.y},rects={}}
    for i,img in ipairs(poses) do
      local x,y=(i-1)%cols*w,(i-1)//cols*h
      sheet:drawImage(img,Point(x,y),255,BlendMode.SRC)
      world.sprites.rects[i]={x=x,y=y,width=img.width,height=img.height}
    end
    sheet:saveAs(join(dir,"actor.png"))
  end
end
