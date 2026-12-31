setblock ~ ~ ~ furnace[lit=true]{BurnTime:200s,CookTime:10s,CookTimeTotal:100s}
summon tnt_minecart ~ ~ ~ {TNTFuse:20}
data modify storage registries:state BurnTime set value 5
