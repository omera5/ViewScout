import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
function protect(input,script){
 return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; Import-Module (Join-Path $PSHOME 'Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1'); $s=[Console]::In.ReadToEnd().Trim(); "+script],{input:input.trim(),encoding:'utf8',windowsHide:true,stdio:['pipe','pipe','ignore']}).trim()
}
export function vault(dir){
 const file=join(dir,'key.dpapi')
 return {
 read(){return existsSync(file)?protect(readFileSync(file,'ascii'),"([System.Net.NetworkCredential]::new([string]::Empty,(ConvertTo-SecureString $s))).Password"):''},
 save(value){
 if(!value)return rmSync(file,{force:true})
 writeFileSync(file,protect(value,'ConvertFrom-SecureString (ConvertTo-SecureString $s -AsPlainText -Force)'),'ascii')
 }
 }
}



