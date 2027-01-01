data modify storage shown:main name set value "Alex"
data modify storage shown:main points set value 5
data modify storage shown:main copy set from storage shown:main name
data modify storage shown:main list append value {title:"First",size:2b}
data merge storage shown:main {settings:{language:"en",volume:1.0f}}
execute store result storage shown:main time int 1 run time query gametime
data modify storage shown:main dimension set from entity @p Dimension
data modify storage shown:main mixed set value "text"
data modify storage shown:main mixed set value 1
data modify entity @e[type=marker,limit=1] data.label set value "Spawn"
