local W={}
local pc=app.pixelColor
local function sprite(rows,colors,drawing)
  local width=#rows[1]
  for _,r in ipairs(rows) do assert(#r==width,"Ragged image") end
  local img=Image(width,#rows)
  drawing.apply(img,{rows=rows,x=0,y=0},colors)
  return img
end
local function tileLayer(s,i)
  local l=assert(s.layers[i],"Missing root layer")
  assert(l.isTilemap,"Expected tilemap")
  return l
end
local function grid(s,l)
  local ts=l.tileset
  local size=ts.grid.tileSize.width
  assert(size==ts.grid.tileSize.height and s.width%size==0 and s.height%size==0,"Expected aligned square tiles")
  return size,s.width//size,s.height//size
end
local function cells(l,f,x,y,sz)
  local c=l:cel(f)
  if not c then return 0 end
  assert(c.position.x%sz==0 and c.position.y%sz==0,"Unaligned map")
  local i,j=x-c.position.x//sz,y-c.position.y//sz
  if i<0 or j<0 or i>=c.image.width or j>=c.image.height then return 0 end
  local value=c.image:getPixel(i,j)
  local index=pc.tileI(value)
  assert(value==pc.tile(index,0) and index<#l.tileset,"Unknown or transformed tile")
  return index
end
local function paint(s,l,o)
  local size,w,h=grid(s,l)
  assert(l.isEditable and #o.rows==h,"Locked layer or invalid grid height")
  local img=Image(w,h,ColorMode.TILEMAP)
  for y,row in ipairs(o.rows) do
    assert(#row==w,"Invalid grid width")
    for x,id in ipairs(row) do
      assert(id>=0 and id<#l.tileset,"Invalid tile ID")
      img:drawPixel(x-1,y-1,pc.tile(id,0))
    end
  end
  assert(o.first<=o.last and o.last<=#s.frames,"Invalid frame range")
  for i=o.first,o.last do
    local old=l:cel(i)
    if old then
      for _,other in ipairs(l.cels) do
        assert(other.frameNumber==i or old.image.id~=other.image.id,"Unlink shared map first")
      end
      old.image=img:clone()
      old.position=Point(0,0)
    else s:newCel(l,i,img:clone(),Point(0,0)) end
  end
end
function W.tiles(s,p,drawing,colors)
  assert(s.selection.isEmpty,"Clear selection")
  local l
  app.transaction("Studio tiles",function()
    if p.action=="create" then
      assert(s.width%p.size==0 and s.height%p.size==0,"Canvas must fit tiles")
      if #s.tilesets==0 then s.gridBounds=Rectangle(0,0,p.size,p.size) end
      app.command.NewLayer{ui=false,name=p.name,tilemap=true,gridBounds=Rectangle(0,0,p.size,p.size)}
      l=app.layer
      assert(l.isTilemap and #l.tileset==1,"Expected a fresh tilemap")
      l.parent=s
      l.stackIndex=p.index or #s.layers
      l.tileset.name=p.name
    else l=tileLayer(s,p.index) end
    assert(l.isEditable,"Locked tilemap")
    local size=grid(s,l)
    for _,item in ipairs(p.tiles or {}) do
      assert(#item.rows==size and #item.rows[1]==size,"Tile size mismatch")
      local t
      if item.id then
        assert(item.id>0 and item.id<#l.tileset,"Invalid tile ID")
        t=l.tileset:tile(item.id)
      else t=s:newTile(l.tileset) end
      t.image=sprite(item.rows,colors,drawing)
      if item.kind then t.data=item.kind end
    end
    if p.rows then paint(s,l,p) end
  end)
  return {index=l.stackIndex,count=#l.tileset-1,name=l.name}
end
function W.actor(s,p,drawing)
  local layer=assert(s.layers[p.index],"Missing actor layer")
  assert(s.selection.isEmpty and layer.isEditable and layer.isImage and not layer.isTilemap and not layer.isBackground,"Expected editable actor layer")
  local poses={}
  for i,rows in ipairs(p.poses) do poses[i]=sprite(rows,p.colors,drawing) end
  local used={}
  app.transaction("Studio actor path",function()
    for _,step in ipairs(p.steps) do
      local i=step.frame
      assert(i<=#s.frames and not used[i],"Unknown or duplicate frame")
      used[i]=true
      local img=assert(poses[step.pose],"Unknown pose")
      assert(step.x+img.width<=s.width and step.y+img.height<=s.height,"Actor outside canvas")
      local c=layer:cel(i)
      if c then
        assert(p.replace,"Occupied actor cel")
        for _,other in ipairs(layer.cels) do assert(other.frameNumber==i or c.image.id~=other.image.id,"Linked actor cel") end
        c.image=img:clone()
        c.position=Point(step.x,step.y)
      else s:newCel(layer,i,img:clone(),Point(step.x,step.y)) end
    end
  end)
  return {steps=#p.steps}
end
function W.inspect(s,p,dir)
  local l=tileLayer(s,p.terrain)
  local sz,w,h=grid(s,l)
  local actor=p.actor and assert(s.layers[p.actor],"Missing actor")
  if actor then assert(actor.isImage and not actor.isTilemap and p.anchor,"Expected actor and anchor") end
  local result={maps={},route={},violations={},width=w,height=h,size=sz}
  local frame=p.sample or 1
  assert(s.frames[frame],"Unknown sample frame")
  for i,layer in ipairs(s.layers) do
    if layer.isTilemap then
      local ts=layer.tileset
      local size=grid(s,layer)
      assert(size==sz,"Mixed tile sizes")
      local m={name=layer.name,index=i,count=#ts-1,kinds={},data={},visible=layer.isVisible}
      for k=1,#ts-1 do m.kinds[k]=ts:tile(k).data end
      for y=0,h-1 do for x=0,w-1 do m.data[#m.data+1]=cells(layer,frame,x,y,sz) end end
      result.maps[#result.maps+1]=m
      if dir then
        local cols=math.min(16,m.count)
        assert(cols>0 and m.count*sz*sz<=4194304,"Empty or oversized atlas")
        local sheet=Image(cols*sz,math.ceil(m.count/cols)*sz)
        for n=0,m.count-1 do sheet:drawImage(ts:tile(n+1).image,Point(n%cols*sz,n//cols*sz),255,BlendMode.SRC) end
        sheet:saveAs(app.fs.joinPath(dir,"tiles-"..i..".png"))
      end
    end
  end
  if actor then
    local allowed={}
    for _,id in ipairs(p.allowed) do allowed[id]=true end
    for i,f in ipairs(s.frames) do
      local c=actor:cel(i)
      local entry={frame=i,ms=math.floor(f.duration*1000+0.5)}
      if c then
        local x,y=c.position.x+p.anchor.x,c.position.y+p.anchor.y
        entry.x=x;entry.y=y
        entry.tile=cells(l,i,x//sz,y//sz,sz)
        entry.ok=x>=0 and y>=0 and x<s.width and y<s.height and allowed[entry.tile]==true
      else entry.ok=false end
      if not entry.ok then table.insert(result.violations,i) end
      table.insert(result.route,entry)
    end
  end
  return result
end
return W
