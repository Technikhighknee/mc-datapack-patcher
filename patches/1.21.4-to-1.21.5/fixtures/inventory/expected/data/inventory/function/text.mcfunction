data modify storage inventory:main title set value "Hello"
tellraw @a {"nbt":"title","storage":"inventory:main","interpret":true}
data modify storage inventory:main name set from entity @e[type=zombie,limit=1] CustomName
