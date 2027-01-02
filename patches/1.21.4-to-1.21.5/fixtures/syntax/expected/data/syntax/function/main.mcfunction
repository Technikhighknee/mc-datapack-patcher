data modify storage syntax:a version set value {v:"1.21.5",id:"1abc",n:-5b,d:1.5e3,f:.5f,l:[a,"2x"]}
give @s stick[custom_data={v:"01","k":"300b",t:"1.21.5",u:_1}]
data modify storage syntax:a v set value "1.2.3"
execute as @e[distance=..5,scores={a=1..}] at @s run setblock ~1 ~ ~-1.5 oak_stairs[facing=north]
say {v:1.21.5}
setblock ~ ~ ~ chest[facing=north]{}
fill ~ ~ ~ ~1 ~1 ~1 minecraft:barrel{} replace stone
setblock ~ ~ ~ white_shulker_box{} replace
setblock ~ ~ ~ chest destroy
setblock ~ ~ ~ chest keep
setblock ~ ~ ~ oak_sign
setblock ~ ~ ~ chest{Items:[]}
data modify storage syntax:a large set value {float:-3.4028235E38f,double:1.7976931348623157E308d,normal:3.4028235E38f}
# The name of a score holder is no data, although it looks like it.
scoreboard players set offset[1_to_5] syntax 1
execute if score offset[1_to_5] syntax matches 1 run scoreboard players operation #{1_a} syntax = b[2_a] syntax
