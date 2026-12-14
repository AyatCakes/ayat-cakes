function enableStatusEmails() {
  const bookId = PropertiesService.getScriptProperties().getProperty("BOOK");
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==="notifyOrderStatus" && t.getTriggerSourceId()===bookId)) {
    ScriptApp.newTrigger("notifyOrderStatus").forSpreadsheet(bookId).onEdit().create();
  }
  console.log("Order status email trigger installed.");
}