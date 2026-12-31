setblock ~ ~ ~ furnace[lit=true]{lit_time_remaining:200s,cooking_time_spent:10s,cooking_total_time:100s}
summon tnt_minecart ~ ~ ~ {fuse:20}
data modify storage registries:state BurnTime set value 5
