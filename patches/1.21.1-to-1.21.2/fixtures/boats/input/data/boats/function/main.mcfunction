summon boat ~ ~ ~ {Type:"spruce",CustomName:'"Ship"'}
summon minecraft:chest_boat ~ ~ ~ {Type:"bamboo"}
summon boat
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:boat",Type:"cherry"}]}
kill @e[type=boat,distance=..5]
execute as @e[type=!minecraft:boat] run say Not a boat
