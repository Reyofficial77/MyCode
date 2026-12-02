mod auth;
mod diagnostics;
mod fs_ops;
mod git_ops;
mod pty;
mod runner;

use std::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(fs_ops::WatcherState(Mutex::new(None)))
        .manage(pty::PtyState(Mutex::new(None)))
        .manage(runner::RunnerState::default())
        .invoke_handler(tauri::generate_handler![
            fs_ops::read_workspace_tree,
            fs_ops::read_file_content,
            fs_ops::write_file_content,
            fs_ops::create_fs_entry,
            fs_ops::rename_fs_entry,
            fs_ops::delete_fs_entry,
            fs_ops::start_workspace_watcher,
            fs_ops::load_workspace_state,
            fs_ops::save_workspace_state,
            pty::start_terminal,
            pty::write_terminal,
            pty::resize_terminal,
            runner::run_code_file,
            runner::stop_code_file,
            runner::format_with_local_prettier,
            diagnostics::run_diagnostics,
            git_ops::git_status,
            git_ops::git_init_repo,
            git_ops::git_stage_file,
            git_ops::git_unstage_file,
            git_ops::git_discard_file,
            git_ops::git_commit,
            git_ops::git_diff_file,
            git_ops::git_list_branches,
            git_ops::git_checkout_branch,
            git_ops::git_pull,
            git_ops::git_push,
            auth::github_start_device_flow,
            auth::github_poll_device_flow,
            auth::github_get_profile,
            auth::github_sign_out,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MyCode IDE");
}
