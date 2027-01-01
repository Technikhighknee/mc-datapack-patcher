summon boat ~ ~ ~ {Type:"spruce",CustomName:'"Ship"'}
summon minecraft:chest_boat ~ ~ ~ {Type:"bamboo"}
summon boat
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:boat",Type:"cherry"}]}
kill @e[type=boat,distance=..5]
execute as @e[type=!minecraft:boat] run say Not a boat
execute if entity @s[type=boat,nbt={Type:"oak"},tag=old] run say Oak
execute if entity @s[type=boat,nbt=!{Type:"oak"}] run say Not oak
kill @e[type=chest_boat]
