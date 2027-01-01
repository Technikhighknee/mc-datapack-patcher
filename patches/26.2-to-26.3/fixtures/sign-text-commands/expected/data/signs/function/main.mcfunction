function datapack_patcher:signs/main_1
data modify block ~ ~ ~ front_text.messages[0] set value {text:"Go"}
data merge block ~ ~ ~ {front_text:{messages:[{click_event:{action:"run_command",command:"say hi"}},"","",""]},allow_op_features:true}
data modify block ~ ~ ~ front_text.messages[1] set value "plain"
