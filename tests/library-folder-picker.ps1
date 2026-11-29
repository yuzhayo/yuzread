param([Parameter(Mandatory=$true)][int]$AppPid, [string]$Folder)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$element=[System.Windows.Automation.AutomationElement]
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class LibraryPickerControl {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr unused, string value);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
}
'@
$descendants=[System.Windows.Automation.TreeScope]::Descendants
$process=New-Object System.Windows.Automation.PropertyCondition($element::ProcessIdProperty,$AppPid)
$title=New-Object System.Windows.Automation.PropertyCondition($element::NameProperty,'Choose Library folder')
$deadline=[DateTime]::UtcNow.AddSeconds(12)
do {
  $windows=$element::RootElement.FindAll([System.Windows.Automation.TreeScope]::Children,$process)
  foreach ($window in $windows) {
    if ($window.Current.Name -eq 'Choose Library folder') {$dialog=$window} else {$dialog=$window.FindFirst($descendants,$title)}
    if ($dialog) {break}
  }
  if (!$dialog) { Start-Sleep -Milliseconds 100 }
} until ($dialog -or [DateTime]::UtcNow -gt $deadline)
if (!$dialog) {throw 'The QA Library folder picker did not appear.'}
function ById([string]$id,[string]$class) {
  $condition=New-Object System.Windows.Automation.PropertyCondition($element::AutomationIdProperty,$id)
  $kind=New-Object System.Windows.Automation.PropertyCondition($element::ClassNameProperty,$class)
  $dialog.FindFirst($descendants,(New-Object System.Windows.Automation.AndCondition($condition,$kind)))
}
if ($Folder) {
  $field=ById '1152' 'Edit'
  if (!$field) {throw 'Folder name field not found in QA picker'}
  $edit=[intptr]$field.Current.NativeWindowHandle
  if (!$edit.ToInt64()) { throw 'Folder field has no native handle' }
  [void][LibraryPickerControl]::SendMessage($edit,0x000C,[IntPtr]::Zero,$Folder)
  $button=ById '1' 'Button'
} else { $button=ById '2' 'Button' }
if (!$button) {throw 'Confirm/cancel control not found in QA picker'}
$target=[intptr]$button.Current.NativeWindowHandle
if (!$target.ToInt64() -or ![LibraryPickerControl]::PostMessage($target,0x00F5,[IntPtr]::Zero,[IntPtr]::Zero)) {throw 'Could not activate the folder dialog button'}
