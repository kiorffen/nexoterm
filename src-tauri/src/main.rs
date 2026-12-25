// 在 Windows 发布模式下隐藏额外弹出的控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    nexoterm_lib::run();
}
