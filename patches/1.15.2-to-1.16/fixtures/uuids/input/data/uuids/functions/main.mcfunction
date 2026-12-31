summon wolf ~ ~ ~ {OwnerUUID:"f81d4fae-7dec-11d0-a765-00a0c91e6bf6",Sitting:1b}
summon cat ~ ~ ~ {OwnerUUID:"0-0-1-0-2",LoveCauseMost:1L,LoveCauseLeast:-2L}
summon armor_stand ~ ~ ~ {UUIDMost:1L,UUIDLeast:2L}
summon area_effect_cloud ~ ~ ~ {Duration:20,OwnerUUIDMost:1L,OwnerUUIDLeast:2L}
summon snowball ~ ~ ~ {owner:{M:1L,L:2L}}
summon item ~ ~ ~ {Item:{id:"minecraft:stone",Count:1b},Owner:{M:1L,L:2L},Thrower:{L:2L,M:1L}}
summon llama_spit ~ ~ ~ {Owner:{OwnerUUIDMost:1L,OwnerUUIDLeast:2L}}
summon fox ~ ~ ~ {TrustedUUIDs:[{M:1L,L:2L},{M:3L,L:4L}]}
summon zombie_villager ~ ~ ~ {ConversionTime:100,ConversionPlayerMost:1L,ConversionPlayerLeast:2L}
summon bee ~ ~ ~ {Anger:200,HurtBy:"f81d4fae-7dec-11d0-a765-00a0c91e6bf6"}
execute as @e[type=wolf,nbt={OwnerUUID:"f81d4fae-7dec-11d0-a765-00a0c91e6bf6"}] run say UUIDMost
give @s player_head{SkullOwner:{Id:"f81d4fae-7dec-11d0-a765-00a0c91e6bf6",Properties:{textures:[{Value:"abc"}]}}}
give @s player_head{SkullOwner:"Notch"}
setblock ~ ~ ~ player_head{Owner:{Id:"f81d4fae-7dec-11d0-a765-00a0c91e6bf6",Name:"Notch"}}
data merge block ~ ~ ~ {Owner:{Name:"Notch"}}
data merge entity @s {Owner:[I;1,2,3,4]}
