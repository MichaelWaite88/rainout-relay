self.addEventListener('push',event=>{
 const {title,body}=event.data.json();
 event.waitUntil(self.registration.showNotification(title,{body,tag:'rainout-relay'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();event.waitUntil(self.clients.openWindow('/'));
});
