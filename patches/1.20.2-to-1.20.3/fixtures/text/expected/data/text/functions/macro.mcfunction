$tellraw @a {"text":"$(name)","color":"$(color)","bold":true}
$tellraw @a {"text":$(count)}
$data merge entity @s {CustomName:'{"text":"$(name)"}'}
$tellraw @a {"text":"Level","color":"Red","extra":[$(extra)]}
