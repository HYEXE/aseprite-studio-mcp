local M={}
function M.resolve(s,path,write)
  local l=s
  if not path then return s end
  for _,i in ipairs(type(path)=="number" and {path} or path) do
    l=assert(l.layers and l.layers[i],"Unknown layer path")
    if write then assert(l.isEditable,"Locked layer or group") end
  end
  return l
end

local function unlocked(l)
  assert(l.isEditable,"Locked descendant")
  if l.isGroup then for _,child in ipairs(l.layers) do unlocked(child) end end
end

function M.apply(s,ops)
  for _,op in ipairs(ops or {}) do
    local l=M.resolve(s,op.layer,true)
    local parent=M.resolve(s,op.parent,true)
    assert(parent==s or parent.isGroup,"Expected group")
    if op.layer then unlocked(l) end
    if op.type=="delete" then
      assert(l.parent~=s or #s.layers>1,"Cannot remove final root layer")
      s:deleteLayer(l)
    else
      if op.type=="move" then
        local ancestor=parent
        while ancestor~=s do
          assert(ancestor~=l,"Cannot move into own subtree")
          ancestor=ancestor.parent
        end
        assert(not l.isBackground,"Cannot move background")
      elseif op.type=="duplicate" then
        assert(l.isImage and not l.isTilemap and not l.isBackground,"Only ordinary image layers can be copied")
        local copy=s:newLayer()
        copy.opacity=l.opacity
        copy.blendMode=l.blendMode
        copy.isVisible=l.isVisible
        copy.data=l.data
        copy.color=l.color
        for _,c in ipairs(l.cels) do
          local fresh=s:newCel(copy,c.frame,c.image:clone(),c.position)
          fresh.opacity=c.opacity
          fresh.zIndex=c.zIndex
          fresh.data=c.data
          fresh.color=c.color
        end
        l=copy
      else
        l=op.type=="group" and s:newGroup() or s:newLayer()
      end
      if op.name then l.name=op.name end
      if l.parent~=parent then l.parent=parent end
      local index=op.index or #parent.layers
      assert(index<=#parent.layers,"Layer index outside destination")
      l.stackIndex=index
      assert(parent.layers[index]==l,"Failed to position layer")
    end
  end
end
return M
