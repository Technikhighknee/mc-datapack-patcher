execute as @e[nbt={HurtByTimestamp:0}] run say safe
data get entity @s HurtByTimestamp
execute if data block ~ ~ ~ {id:"minecraft:bed"} run say bed
summon zombie ~ ~ ~ {ticks_since_last_hurt_by_mob:5}
give @s minecraft:red_bed
data merge entity @s {Item:{id:"minecraft:bedrock"}}
say HurtByTimestamp
