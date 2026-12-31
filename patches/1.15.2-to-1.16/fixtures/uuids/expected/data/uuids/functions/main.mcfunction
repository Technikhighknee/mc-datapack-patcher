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
