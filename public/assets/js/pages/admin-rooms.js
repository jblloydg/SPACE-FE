/**
 * SPACE — Rooms (owner: FE-2). Page: app/Views/pages/admin/rooms.php. Uses admin-crud.js.
 */
(function () {
  'use strict';
  var TYPES = [['CLASSROOM', 'Classroom'], ['LABORATORY', 'Laboratory']];

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U || !window.SPACE.adminCrud) return;
    var esc = shell.esc;

    function photos(room, reload) {
      shell.call('GET', '/rooms/' + room.id).then(function (res) {
        if (!res.ok) { shell.notice(U.errorText(res.error)); return; }
        var list = res.data.photos || [];
        U.dialog({
          title: 'Photos of ' + room.code, go: 'Upload photo',
          html: (list.length ? '<div class="sp-photo-grid mb-3">' + list.map(function (p) {
              return '<figure><img src="' + esc(U.base() + '/' + p.file_path) + '" alt="' + esc(p.caption || 'Photo of ' + room.code) + '" loading="lazy">' +
                '<figcaption>' + esc(p.caption || '') + '</figcaption>' +
                '<button type="button" class="btn btn-outline-secondary btn-sm" data-photo-del="' + esc(p.id) + '">Remove</button></figure>';
            }).join('') + '</div>' : '<p class="sp-empty-line">No photos yet.</p>') +
            '<label class="form-label" for="ph-file">Add a photo <span class="text-body-secondary">(JPG, PNG or WebP, up to 3 MB)</span></label>' +
            '<input class="form-control" type="file" id="ph-file" accept="image/jpeg,image/png,image/webp">' +
            '<label class="form-label mt-2" for="ph-caption">Caption <span class="text-body-secondary">(optional)</span></label>' +
            '<input class="form-control" id="ph-caption" maxlength="150">',
          init: function (body) {
            body.addEventListener('click', function (ev) {
              var b = ev.target.closest('[data-photo-del]'); if (!b) return;
              b.disabled = true;
              shell.call('DELETE', '/rooms/' + room.id + '/photos/' + b.getAttribute('data-photo-del')).then(function (r) {
                if (!r.ok) { b.disabled = false; shell.notice(U.errorText(r.error)); return; }
                b.closest('figure').remove(); shell.notice('Photo removed.', 'success'); reload();
                body.querySelector('#ph-file').focus();   // the pressed button is gone: keep focus inside the window
              });
            });
          },
          run: function (body) {
            var file = body.querySelector('#ph-file').files[0];
            if (!file) return U.stop('Choose a photo first.');
            if (file.size > 3 * 1024 * 1024) return U.stop('That photo is bigger than 3 MB.');
            var fd = new FormData();
            fd.append('photo', file);
            fd.append('caption', body.querySelector('#ph-caption').value.trim());
            return U.upload('/rooms/' + room.id + '/photos', fd);
          },
          after: function () { shell.notice('Photo added to ' + room.code + '.', 'success'); reload(); },
        });
      });
    }

    window.SPACE.adminCrud({
      root: document.querySelector('[data-crud]'), endpoint: '/rooms', noun: 'room', hidden: 'include_hidden',
      filters: [{ name: 'room_type', label: 'Type', options: TYPES }],
      sort: function (a, b) { return a.code < b.code ? -1 : 1; },
      title: function (r) { return r.code + (r.name && r.name !== r.code ? ' · ' + r.name : ''); },
      lines: function (r) {
        return [[r.room_type === 'LABORATORY' ? 'Laboratory' : 'Classroom', r.building, r.floor != null ? 'floor ' + r.floor : '', r.capacity ? r.capacity + ' seats' : ''].filter(Boolean).join(' · '),
          r.notes, Number(r.photo_count) ? r.photo_count + (Number(r.photo_count) === 1 ? ' photo' : ' photos') : ''];
      },
      chips: function (r) { return Number(r.is_active) ? [] : [['PENDING', 'Not bookable']]; },
      actions: function (r) {
        return '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/app/room?id=' + r.id) + '">Week</a>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm" data-extra="photos" data-id="' + esc(r.id) + '">Photos</button>';
      },
      onExtra: function (name, row, reload) { if (name === 'photos') photos(row, reload); },
      deleteText: function () { return 'It disappears from the room finder and booking. Its history stays, and you can show it again.'; },
      fields: [
        { name: 'code', label: 'Room code', required: true, max: 20, format: 'code', placeholder: 'RM-104', help: 'Letters, numbers, spaces, dots and dashes.' },
        { name: 'name', label: 'Name', required: true, max: 100, placeholder: 'Room 104' },
        { name: 'room_type', label: 'Type', type: 'select', required: true, options: TYPES, value: 'CLASSROOM' },
        { name: 'capacity', label: 'Seats', type: 'number', min: 1, maxValue: 1000 },
        { name: 'building', label: 'Building', max: 100 },
        { name: 'floor', label: 'Floor', type: 'number', min: 0, maxValue: 20 },
        { name: 'notes', label: 'Notes', max: 255, full: true, placeholder: 'Example: projector, no aircon' },
        { name: 'is_active', label: 'Can be booked', type: 'check', value: 1, full: true, help: 'Untick to keep the room listed but stop new bookings.' },
      ],
    });
  });
})();
