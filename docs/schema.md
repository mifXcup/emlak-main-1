# Veritabani Semasi
Bu dosya canli tablolari ve release cikisi icin kritik alanlari ozetler.

## users
Tum kullanici profilleri.

Onemli kolonlar:
- `id`
- `auth_id`
- `email`
- `full_name`
- `phone`
- `role`
- `avatar_url`
- `created_by`
- `agency_id`
- `employee_access_level`
- `city`
- `district`
- `push_token`
- `created_at`
- `updated_at`

Not:
- `role`: `admin | agent | landlord | tenant | employee`
- `employee_access_level`: `full | limited`

## properties
Ofis, landlord ve tenant iliskili mulkler.

Onemli kolonlar:
- `id`
- `agent_id`
- `employee_id`
- `landlord_id`
- `tenant_id`
- `address`
- `city`
- `district`
- `status`
- `monthly_rent`
- `dues_amount`
- `deposit_amount`
- `rent_day`
- `dues_day`
- `contract_start`
- `contract_end`
- `images`

## receipts
Odeme ve dekont kayitlari.

Onemli kolonlar:
- `id`
- `property_id`
- `receipt_type`
- `amount`
- `month`
- `status`
- `document_url`
- `storage_path`
- `notes`
- `uploaded_by`
- `reviewed_by`
- `replaces_receipt_id`
- `pending_since_at`
- `withdrawn_at`
- `decision_revoked_at`
- `created_at`
- `updated_at`

## receipt_events
Dekont audit timeline kayitlari.

Onemli kolonlar:
- `receipt_id`
- `event_type`
- `actor_id`
- `detail`
- `created_at`

## maintenance_requests
Bakim ve ariza talepleri.

Onemli kolonlar:
- `id`
- `property_id`
- `title`
- `description`
- `status`
- `priority`
- `photo_urls`
- `created_by`
- `creator_name`
- `creator_role`
- `tenant_approved_at`
- `created_at`
- `updated_at`

## notifications
Sistem ici bildirimler.

Onemli kolonlar:
- `id`
- `user_id`
- `type`
- `title`
- `message`
- `body`
- `related_id`
- `read`
- `created_at`

Guncel `type` degerleri:
- `maintenance`
- `receipt`
- `task`
- `announcement`
- `team_message`

## team_tasks
Ofis icindeki gorev akisi.

Onemli kolonlar:
- `id`
- `office_owner_id`
- `created_by`
- `assignee_id`
- `task_type`
- `title`
- `description`
- `property_id`
- `customer_name`
- `customer_phone`
- `scheduled_at`
- `repeat_enabled`
- `status`
- `started_at`
- `completed_at`
- `completion_note`
- `completion_photo_urls`
- `created_at`
- `updated_at`

## team_messages
Ofis ici ortak mesaj kanali.

Onemli kolonlar:
- `id`
- `office_id`
- `sender_id`
- `body`
- `created_at`

## announcements
Ofis ici duyuru govdesi.

Onemli kolonlar:
- `id`
- `office_owner_id`
- `created_by`
- `title`
- `body`
- `attachment_path`
- `attachment_kind`
- `created_at`
- `updated_at`

## announcement_recipients
Duyuru alicilari ve okuma durumu.

Onemli kolonlar:
- `announcement_id`
- `user_id`
- `read_at`
- `reminded_at`
- `reminder_count`
- `created_at`

Primary key:
- `(announcement_id, user_id)`

## property_documents
Mulk belgeleri.

Onemli kolonlar:
- `id`
- `property_id`
- `category`
- `title`
- `file_url`
- `storage_path`
- `uploaded_by`
- `created_at`

Tipik kategoriler:
- `contract`
- `insurance`
- `deed`
- `bill`
- `other`

## calendar_events
Takvim ve hatirlatici kayitlari.

Onemli kolonlar:
- `id`
- `property_id`
- `user_id`
- `title`
- `event_type`
- `event_date`
- `status`
- `created_at`

## ad_campaigns
Mobil dashboard reklam ve sponsorlu icerikler.

Onemli kolonlar:
- `id`
- `type`
- `title`
- `body`
- `image_url`
- `link_url`
- `sort_order`
- `active`
- `start_date`
- `end_date`
- `client_name`
- `client_avatar`
- `client_rating`
- `service_icon`
- `daily_frequency`
- `lock_duration`
- `modal_width_pct`
- `image_height_pct`
- `start_hour`
- `company_name`
- `company_logo`
- `contact_email`
- `contact_phone`
- `target_roles`
- `target_provinces`
- `target_districts`
- `target_agency_ids`
- `created_at`
- `updated_at`

## ad_impressions
Interstitial gosterim frekansi takibi.

Onemli kolonlar:
- `ad_id`
- `user_id`
- `shown_date`
- `show_count`
- `last_shown_at`

## Iliskiler
- `properties.agent_id -> users.id`
- `properties.employee_id -> users.id`
- `properties.landlord_id -> users.id`
- `properties.tenant_id -> users.id`
- `receipts.property_id -> properties.id`
- `receipt_events.receipt_id -> receipts.id`
- `maintenance_requests.property_id -> properties.id`
- `team_tasks.office_owner_id -> users.id`
- `team_tasks.assignee_id -> users.id`
- `team_tasks.property_id -> properties.id`
- `team_messages.office_id -> users.id`
- `team_messages.sender_id -> users.id`
- `announcements.office_owner_id -> users.id`
- `announcement_recipients.announcement_id -> announcements.id`
- `announcement_recipients.user_id -> users.id`
- `notifications.user_id -> users.id`
- `ad_impressions.ad_id -> ad_campaigns.id`
- `ad_impressions.user_id -> users.id`

## Storage
Canli bucket'lar:
- `avatars`
- `agency-branding`
- `ad-media`
- `property-images`
- `property-documents`
- `maintenance-photos`
- `task-photos`
- `announcement-files`
- `receipts`
- `tenant-documents`
