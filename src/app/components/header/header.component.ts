import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  filterOutline,
  notificationsOutline,
  personCircle,
  personCircleOutline,
  walletOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  standalone: true,
  imports: [IonIcon, CommonModule]
})
export class HeaderComponent {
  @Input() title = 'Gasto Fácil';
  @Input() subtitle?: string;
  @Input() iconName = 'person-circle';
  @Input() backButton = false;
  @Input() showNotifications = false;
  @Input() showProfile = false;
  @Input() notificationIconName = 'notifications-outline';
  @Input() profileIconName = 'person-circle-outline';

  @Output() perfilClick = new EventEmitter<void>();
  @Output() backClick = new EventEmitter<void>();
  @Output() notificationsClick = new EventEmitter<void>();

  constructor() {
    addIcons({
      arrowBackOutline,
      filterOutline,
      notificationsOutline,
      personCircle,
      personCircleOutline,
      walletOutline
    });
  }

  irAPerfil() {
    this.perfilClick.emit();
  }
}
