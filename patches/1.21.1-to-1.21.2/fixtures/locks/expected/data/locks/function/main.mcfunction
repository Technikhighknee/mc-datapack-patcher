setblock ~ ~ ~ barrel[facing=up]{lock:{components:{"minecraft:custom_name":'"."'}}} replace
execute if block ~ ~ ~ dropper{lock:{components:{"minecraft:custom_name":'"Key"'}}} run say Locked
data modify block ~ ~ ~ lock set value {components:{"minecraft:custom_name":'"Key"'}}
data modify block ~ ~ ~ lock set value {}
data remove block ~ ~ ~ lock
