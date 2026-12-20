local s=Sprite(12,12)
local l=s.layers[1]
local g=s:newGroup()
l.parent=g
g.isVisible=false
l.name="ink"
local c=l:cel(1)
local img=Image(3,3)
img:drawPixel(0,0,app.pixelColor.rgba(222,100,18,255))
img:drawPixel(2,2,app.pixelColor.rgba(218,10,15,255))
c.image=img
c.position=Point(3,4)
c.opacity=173
c.zIndex=1
c.data="fixture"
local lock=s:newLayer()
lock.isEditable=false
s:saveAs(app.params.path)
