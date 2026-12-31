using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace DoubaoSplash
{
    internal sealed class Settings : Form
    {
        private static readonly Color Ink = Color.FromArgb(31, 32, 36);
        private static readonly Color Subtle = Color.FromArgb(100, 104, 113);
        private static readonly Color Red = Color.FromArgb(196, 24, 43);
        private const string ShortcutName = Program.Title + ".lnk";

        private readonly RadioButton automatic = Option("自动识别");
        private readonly RadioButton manual = Option("指定 Doubao.exe");
        private readonly RadioButton web = Option("始终使用网页版");
        private readonly TextBox path = new TextBox();
        private readonly Button browse = ActionButton("浏览…", false);
        private readonly ToolTip tips = new ToolTip();

        internal Settings()
        {
            SuspendLayout();
            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Microsoft YaHei UI", 10F);
            Text = Program.Title;
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.Sizable;
            BackColor = Color.White;
            ForeColor = Ink;
            MinimumSize = new Size(525, 365);
            ClientSize = new Size(630, 454);

            var body = new Panel { Dock = DockStyle.Fill, AutoScroll = true, TabIndex = 0 };
            var list = new TableLayoutPanel {
                ColumnCount = 1, Dock = DockStyle.Top, AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink, Padding = new Padding(28, 21, 28, 14)
            };
            list.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            list.Controls.Add(new Label {
                Text = "启动设置", AutoSize = true, Font = new Font(Font.FontFamily, 17F, FontStyle.Bold),
                Margin = new Padding(0, 0, 0, 4)
            });
            list.Controls.Add(new Label {
                Text = "选择启动目标。播放开屏时，豆包会同步打开。", ForeColor = Subtle,
                AutoSize = true, Margin = new Padding(1, 0, 0, 16)
            });

            // Keep the three choices in a single parent for native arrow-key navigation.
            string found = Target.FindClient();
            var detected = new Label {
                Text = String.IsNullOrEmpty(found) ? "未找到本机客户端，将打开豆包网页版。" : found,
                Anchor = AnchorStyles.Left | AnchorStyles.Right, AutoEllipsis = true, Height = 26,
                ForeColor = Subtle, UseMnemonic = false, Margin = new Padding(23, 0, 0, 4)
            };
            tips.SetToolTip(detected, detected.Text);
            list.Controls.Add(automatic);
            list.Controls.Add(detected);
            list.Controls.Add(manual);

            var picker = new TableLayoutPanel {
                Dock = DockStyle.Top, AutoSize = true, ColumnCount = 2, RowCount = 1,
                Margin = new Padding(23, 0, 0, 4)
            };
            picker.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            picker.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            path.Anchor = AnchorStyles.Left | AnchorStyles.Right;
            path.Margin = new Padding(0, 0, 10, 0);
            path.AccessibleName = "豆包客户端路径";
            path.BorderStyle = BorderStyle.FixedSingle;
            browse.Click += ChooseFile;
            picker.Controls.Add(path, 0, 0);
            picker.Controls.Add(browse, 1, 0);
            list.Controls.Add(picker);
            list.Controls.Add(web);
            list.Controls.Add(new Label {
                Text = "在默认浏览器中打开豆包。", AutoSize = true,
                ForeColor = Subtle, Margin = new Padding(23, 0, 0, 10)
            });
            body.Controls.Add(list);

            var footer = new TableLayoutPanel {
                Dock = DockStyle.Bottom, AutoSize = true, ColumnCount = 4, RowCount = 1,
                Padding = new Padding(28, 15, 28, 22), TabIndex = 1
            };
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var create = ActionButton("创建桌面快捷方式", false);
            tips.SetToolTip(create, "单独创建「" + Path.GetFileNameWithoutExtension(ShortcutName) + "」");
            create.Click += CreateShortcut;
            var cancel = ActionButton("取消", false);
            cancel.DialogResult = DialogResult.Cancel;
            cancel.Click += delegate { Close(); };
            cancel.Margin = new Padding(0, 0, 10, 0);
            var save = ActionButton("保存并关闭", true);
            save.Click += SaveSettings;
            footer.Controls.Add(create, 0, 0);
            footer.Controls.Add(cancel, 2, 0);
            footer.Controls.Add(save, 3, 0);
            AcceptButton = save;
            CancelButton = cancel;
            Controls.Add(body);
            Controls.Add(footer);

            manual.CheckedChanged += delegate { path.Enabled = browse.Enabled = manual.Checked; };
            string value = Target.Load();
            if (String.IsNullOrWhiteSpace(value)) automatic.Checked = true;
            else if (String.Equals(value, "web", StringComparison.OrdinalIgnoreCase)) web.Checked = true;
            else { path.Text = value; manual.Checked = true; }
            path.Enabled = browse.Enabled = manual.Checked;
            ResumeLayout(true);
        }

        private static RadioButton Option(string label)
        {
            var radio = new RadioButton {
                Text = label, AutoSize = true, Margin = new Padding(2, 12, 0, 5)
            };
            radio.CheckedChanged += delegate { radio.ForeColor = radio.Checked ? Red : Ink; };
            return radio;
        }

        private static Button ActionButton(string label, bool primary)
        {
            var button = new Button {
                Text = label, FlatStyle = FlatStyle.Flat, AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink, Padding = new Padding(12, 4, 12, 4),
                Margin = System.Windows.Forms.Padding.Empty, BackColor = primary ? Red : Color.White,
                ForeColor = primary ? Color.White : Ink, UseVisualStyleBackColor = false
            };
            button.FlatAppearance.BorderColor = primary ? Red : Color.FromArgb(216, 218, 222);
            button.FlatAppearance.MouseOverBackColor = primary ? Color.FromArgb(175, 16, 35) : Color.FromArgb(246, 246, 248);
            return button;
        }

        private void ChooseFile(object sender, EventArgs e)
        {
            using (var file = new OpenFileDialog {
                Title = "选择豆包客户端", Filter = "豆包客户端 (Doubao.exe)|Doubao.exe",
                CheckFileExists = true, CheckPathExists = true, RestoreDirectory = true
            }) {
                if (file.ShowDialog(this) == DialogResult.OK) path.Text = file.FileName;
            }
        }

        private void SaveSettings(object sender, EventArgs e)
        {
            try {
                string choice = web.Checked ? "web" : "";
                if (manual.Checked) {
                    choice = path.Text.Trim().Trim('"').Trim();
                    if (!Target.Valid(choice)) {
                        MessageBox.Show(this, "请指定有效的 Doubao.exe 完整路径。", Text,
                            MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        path.Focus();
                        return;
                    }
                }
                Target.Save(choice);
                DialogResult = DialogResult.OK;
                Close();
            } catch (Exception error) {
                MessageBox.Show(this, "无法保存启动设置。\r\n" + error.Message, Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void CreateShortcut(object sender, EventArgs e)
        {
            try {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                if (!Directory.Exists(desktop)) throw new DirectoryNotFoundException("无法访问桌面文件夹。");
                string destination = Path.Combine(desktop, ShortcutName);
                if (File.Exists(destination) || Directory.Exists(destination)) {
                    MessageBox.Show(this, "桌面已有同名项目，已保留原文件。", Text,
                        MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                // Save to our own staging path. File.Move refuses to overwrite a
                // shortcut even if one appears while the shell is writing.
                string temp = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N") + ".lnk");
                object shell = null, shortcut = null;
                bool staged = false;
                try {
                    shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                    shortcut = ((dynamic)shell).CreateShortcut(temp);
                    dynamic link = shortcut;
                    link.TargetPath = Application.ExecutablePath;
                    link.WorkingDirectory = Path.GetDirectoryName(Application.ExecutablePath);
                    link.IconLocation = Application.ExecutablePath + ",0";
                    link.Description = "播放开屏动画，同时打开豆包";
                    link.Save();
                    staged = true;
                    File.Move(temp, destination);
                    staged = false;
                } finally {
                    if (shortcut != null) Marshal.FinalReleaseComObject(shortcut);
                    if (shell != null) Marshal.FinalReleaseComObject(shell);
                    if (staged) File.Delete(temp);
                }
                MessageBox.Show(this, "已在桌面创建「" + Program.Title + "」。", Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Information);
            } catch (Exception error) {
                MessageBox.Show(this, "创建快捷方式失败。\r\n" + error.Message, Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) tips.Dispose();
            base.Dispose(disposing);
        }
    }
}
