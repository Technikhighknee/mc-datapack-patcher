summon wolf ~ ~ ~ {Owner:[I;-132296786,2112623056,-1486552928,-920753162],Sitting:1b}
summon cat ~ ~ ~ {Owner:[I;0,1,0,2],LoveCause:[I;0,1,-1,-2]}
summon armor_stand ~ ~ ~ {UUID:[I;0,1,0,2]}
summon area_effect_cloud ~ ~ ~ {Duration:20,Owner:[I;0,1,0,2]}
summon snowball ~ ~ ~ {Owner:[I;0,1,0,2]}
summon item ~ ~ ~ {Item:{id:"minecraft:stone",Count:1b},Owner:[I;0,1,0,2],Thrower:[I;0,1,0,2]}
summon llama_spit ~ ~ ~ {Owner:[I;0,1,0,2]}
summon fox ~ ~ ~ {Trusted:[[I;0,1,0,2],[I;0,3,0,4]]}
summon zombie_villager ~ ~ ~ {ConversionTime:100,ConversionPlayer:[I;0,1,0,2]}
summon bee ~ ~ ~ {AngerTime:200,AngryAt:[I;-132296786,2112623056,-1486552928,-920753162]}
execute as @e[type=wolf,nbt={Owner:[I;-132296786,2112623056,-1486552928,-920753162]}] run say UUIDMost
give @s player_head{SkullOwner:{Id:[I;-132296786,2112623056,-1486552928,-920753162],Properties:{textures:[{Value:"abc"}]}}}
give @s player_head{SkullOwner:"Notch"}
setblock ~ ~ ~ player_head{SkullOwner:{Id:[I;-132296786,2112623056,-1486552928,-920753162],Name:"Notch"}}
data merge block ~ ~ ~ {SkullOwner:{Name:"Notch"}}
data merge entity @s {Owner:[I;1,2,3,4]}
execute store result score @s uuid run data get entity @s UUID[0] 1
execute store result score @s uuid run data get entity @s Leash.UUID[2] 4294967296
data modify entity @e[type=arrow,limit=1] Owner set from entity @s UUID
data modify entity @e[type=arrow,limit=1] Owner set from entity @s UUID
data modify entity @e[type=snowball,limit=1] Owner set from entity @s UUID
data modify entity @e[type=wolf,limit=1] Owner set from entity @e[type=cat,limit=1] Owner
execute as @e[type=wolf] if data entity @s Owner run say tame
execute as @e[type=wolf] unless data entity @s Owner at @s run say wild
summon pig ~ ~ ~ {Leash:{UUID:[I;0,1,0,2]}}
summon shulker_bullet ~ ~ ~ {Owner:[I;0,1,0,2],Target:[I;0,1,0,2]}
summon villager ~ ~ ~ {Gossips:[{Type:"trading",Value:10,Target:[I;0,1,0,2]}]}
