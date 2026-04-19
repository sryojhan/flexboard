import { DOMCard } from "./DOMCard";
import { DOMBoard } from "./DOMBoard";
import { Card } from "../models/card";
import { Column } from "../models/column";
import { ImageCompressor } from "../utils/ImageCompressor";


const DOMModal = (function () {


    const edit_modalBackground = document.querySelector('.modal-background.card-edit');
    const edit_modal = edit_modalBackground.querySelector('.modal.card-edit');

    const modalBackground = document.querySelector('.modal-background.card-show');
    const modal = modalBackground.querySelector('.modal.card-show');

    let tempAttachments = [];

    const getDocumentIconColor = function (documentType) {
        const colorMap = {
            'PDF': '#e53935',
            'Word': '#2b579a',
            'Excel': '#217346',
            'PowerPoint': '#d24726',
            'Text': '#666666',
            'CSV': '#217346',
            'RTF': '#666666',
            'Document': '#666666'
        };
        return colorMap[documentType] || colorMap['Document'];
    };

    const RenderAttachmentsPreview = function (container, attachments, isEditable = false) {
        container.innerHTML = '';

        if (!attachments || attachments.length === 0) {
            const emptyMsg = document.createElement('p');
            emptyMsg.classList.add('no-attachments');
            emptyMsg.textContent = isEditable ? 'Drag & drop images or documents here or click to select' : 'No attachments';
            container.appendChild(emptyMsg);
            return;
        }

        attachments.forEach((attachment, index) => {
            const item = document.createElement('div');
            item.classList.add('attachment-item');
            item.dataset.index = index;

            if (attachment.type === 'image') {
                const imgContainer = document.createElement('div');
                imgContainer.classList.add('attachment-image-container');

                const img = document.createElement('img');
                img.src = attachment.thumbnail || attachment.data;
                img.alt = attachment.name;
                img.classList.add('attachment-thumbnail');

                imgContainer.appendChild(img);
                item.appendChild(imgContainer);
            } else if (attachment.type === 'document') {
                const docContainer = document.createElement('div');
                docContainer.classList.add('attachment-document-container');
                
                const color = getDocumentIconColor(attachment.documentType);
                docContainer.style.backgroundColor = color;

                const docIcon = document.createElement('div');
                docIcon.classList.add('attachment-document-icon');
                docIcon.textContent = attachment.documentType || 'DOC';

                docContainer.appendChild(docIcon);
                item.appendChild(docContainer);
            }

            const info = document.createElement('div');
            info.classList.add('attachment-info');

            const name = document.createElement('span');
            name.classList.add('attachment-name');
            name.textContent = attachment.name;
            name.title = attachment.name;

            const meta = document.createElement('div');
            meta.classList.add('attachment-meta');

            const typeLabel = document.createElement('span');
            typeLabel.classList.add('attachment-type');
            if (attachment.type === 'image') {
                typeLabel.textContent = 'Image';
                if (attachment.compressionRatio) {
                    typeLabel.textContent += ` (${attachment.compressionRatio}% compressed)`;
                }
            } else if (attachment.type === 'document') {
                typeLabel.textContent = attachment.documentType || 'Document';
            }

            const size = document.createElement('span');
            size.classList.add('attachment-size');
            const sizeKB = Math.round((attachment.compressedSize || attachment.originalSize || 0) / 1024);
            size.textContent = sizeKB > 0 ? `${sizeKB} KB` : 'Processing...';

            meta.appendChild(typeLabel);
            meta.appendChild(size);

            info.appendChild(name);
            info.appendChild(meta);
            item.appendChild(info);

            if (isEditable) {
                const deleteBtn = document.createElement('button');
                deleteBtn.classList.add('attachment-delete');
                deleteBtn.innerHTML = '&times;';
                deleteBtn.title = 'Remove attachment';
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const idx = parseInt(item.dataset.index);
                    tempAttachments.splice(idx, 1);
                    RenderAttachmentsPreview(container, tempAttachments, true);
                });
                item.appendChild(deleteBtn);
            }

            item.addEventListener('click', () => {
                if (attachment.type === 'image' && attachment.data) {
                    ShowImagePreview(attachment);
                }
            });

            container.appendChild(item);
        });
    };

    const ShowImagePreview = function (attachment) {
        let previewOverlay = document.querySelector('.image-preview-overlay');

        if (!previewOverlay) {
            previewOverlay = document.createElement('div');
            previewOverlay.classList.add('image-preview-overlay', 'hidden');
            document.body.appendChild(previewOverlay);

            const closeBtn = document.createElement('button');
            closeBtn.classList.add('image-preview-close');
            closeBtn.innerHTML = '&times;';
            closeBtn.addEventListener('click', () => {
                previewOverlay.classList.add('hidden');
            });

            const img = document.createElement('img');
            img.classList.add('image-preview-img');

            previewOverlay.appendChild(closeBtn);
            previewOverlay.appendChild(img);

            previewOverlay.addEventListener('click', (e) => {
                if (e.target === previewOverlay) {
                    previewOverlay.classList.add('hidden');
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !previewOverlay.classList.contains('hidden')) {
                    previewOverlay.classList.add('hidden');
                }
            });
        }

        const img = previewOverlay.querySelector('.image-preview-img');
        img.src = attachment.data;
        img.alt = attachment.name;

        previewOverlay.classList.remove('hidden');
    };

    const HandleFileUpload = async function (files) {
        if (files.length === 0) {
            ShowToast('Please select files to upload', 'error');
            return;
        }

        const uploadArea = edit_modal.querySelector('.attachments-upload-area');
        if (uploadArea) {
            uploadArea.classList.add('processing');
        }

        const { results, errors } = await ImageCompressor.processMultipleFiles(files);

        results.forEach(attachment => {
            tempAttachments.push(attachment);
        });

        if (errors.length > 0) {
            errors.forEach(err => {
                ShowToast(`Failed to process ${err.name}: ${err.error}`, 'error');
            });
        }

        const previewContainer = edit_modal.querySelector('.attachments-preview-container');
        if (previewContainer) {
            RenderAttachmentsPreview(previewContainer, tempAttachments, true);
        }

        if (uploadArea) {
            uploadArea.classList.remove('processing');
        }

        if (results.length > 0) {
            ShowToast(`Added ${results.length} attachment${results.length > 1 ? 's' : ''}`, 'success');
        }
    };

    const ShowToast = function (message, type = 'info') {
        const container = document.querySelector('.information-toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.classList.add('information-toast', 'visible');

        if (type === 'error') {
            toast.classList.add('toast-error');
        } else if (type === 'warning') {
            toast.classList.add('toast-warning');
        }

        toast.innerHTML = `<span>${message}</span>`;

        const closeBtn = document.createElement('span');
        closeBtn.style.cssText = 'position:absolute;right:15px;top:50%;transform:translateY(-50%);cursor:pointer;';
        closeBtn.innerHTML = '&times;';
        closeBtn.addEventListener('click', () => {
            toast.classList.remove('visible');
            setTimeout(() => toast.remove(), 300);
        });
        toast.appendChild(closeBtn);

        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => {
                if (toast.parentNode) toast.remove();
            }, 300);
        }, 3000);
    };


    const InitialiseModal = (function () {

        
        window.addEventListener('keydown', (event)=>{

            if (event.key === 'Escape') {

                CloseModal();
                CloseEditModal();
            }
        });


        edit_modalBackground.addEventListener('mousedown', (event) => {

            CloseEditModal();
        });

        modalBackground.addEventListener('mousedown', (event) => {

            CloseModal();
        });
        


        edit_modal.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });

        modal.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });


        /* Show modal*/
        const doneButton = modal.querySelector('#show-modal-done')
        doneButton.addEventListener('click', (e) => {

            CloseModal();
        });


        const editButton = modal.querySelector('#show-modal-edit')
        editButton.addEventListener('click', (e) => {

            CloseModal();
            OpenEditModal(lastCard);
        });


        /* Edit modal*/


        const cancelButton = edit_modal.querySelector('#cancel-button');
        cancelButton.addEventListener('click', () => {

            CloseEditModal()
        });

        const saveButton = edit_modal.querySelector('#save-button');
        saveButton.addEventListener('click', (e) => {

            SaveEditModalValues();
            CloseEditModal();
        });


        const uploadArea = edit_modal.querySelector('.attachments-upload-area');
        const fileInput = edit_modal.querySelector('#attachment-file-input');

        if (uploadArea && fileInput) {
            uploadArea.addEventListener('click', (e) => {
                if (!e.target.closest('.attachment-item') && !e.target.closest('.attachment-delete')) {
                    fileInput.click();
                }
            });

            fileInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    HandleFileUpload(e.target.files);
                    fileInput.value = '';
                }
            });

            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.classList.add('drag-over');
            });

            uploadArea.addEventListener('dragleave', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('drag-over');
            });

            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('drag-over');

                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    HandleFileUpload(e.dataTransfer.files);
                }
            });
        }



    })();

    const title = document.querySelector('#card-title-show');
    const description = document.querySelector('#card-description-show');
    const showAttachmentsContainer = modal.querySelector('.attachments-container');

    let lastCard = null;
    const OpenModal = function (card) {

        modalBackground.classList.remove('hidden');

        title.textContent = card.title;
        description.textContent = card.description;

        if (showAttachmentsContainer) {
            RenderAttachmentsPreview(showAttachmentsContainer, card.attachments, false);
        }

        lastCard = card;
        modal.classList.add(card.color);
    }

    const editTitle = document.querySelector("#name");
    const editDescription = document.querySelector("#description");
    const editAttachmentsContainer = edit_modal.querySelector('.attachments-preview-container');

    const colors = ['green', 'yellow', 'orange', 'red', 'blue', 'turqoise', 'purple', 'pink', 'grey'];

    const OpenEditModal = function (card) {

        lastCard = card;
        edit_modalBackground.classList.remove('hidden');


        currentlySelectedColor = colors.indexOf(card.color);
        UpdateSelectedColor();

        editTitle.value = card.title;
        editDescription.value = card.description;

        tempAttachments = card.attachments ? [...card.attachments] : [];
        if (editAttachmentsContainer) {
            RenderAttachmentsPreview(editAttachmentsContainer, tempAttachments, true);
        }

        editTitle.focus();
    }

    const SaveEditModalValues = function () {

        lastCard.title = editTitle.value;
        lastCard.description = editDescription.value;

        lastCard.color = colors[currentlySelectedColor];

        lastCard.attachments = [...tempAttachments];

        DOMCard.UpdateElement(lastCard);
        DOMBoard.SaveBoard();

        isBeingInitialised = false;
    }


    const colorSelector = edit_modal.querySelector(".color-selector");
    const colorButtons = colorSelector.querySelectorAll('.color-selector-button');

    let currentlySelectedColor = 0;

    const UpdateSelectedColor = function () {

        colorButtons.forEach((color, idx) => {


            if (idx === currentlySelectedColor) {

                color.classList.add('selected');
            }
            else {
                color.classList.remove('selected');
            }
        });

    };

    UpdateSelectedColor();

    colorButtons.forEach((color, idx) => {

        color.addEventListener('click', () => {

            currentlySelectedColor = idx;
            UpdateSelectedColor();
        });

    });




    const CloseModal = function () {

        if(modalBackground.classList.contains('hidden')) return;

        modal.classList.remove(lastCard.color);
        modalBackground.classList.add('hidden');
    }


    let isBeingInitialised = false;
    const FirstCardInitialisation = function () {

        isBeingInitialised = true;
    }

    const CloseEditModal = function () {

        if(edit_modalBackground.classList.contains('hidden')) return;


        if (isBeingInitialised) {

            const card = lastCard;

            //Remove card from columns
            Column.EraseCardFromHierarchy(card);

            //Remove card from card list
            Card.RemoveCard(card);

            //Remove card from DOM
            card.element.remove();

            DOMBoard.SaveBoard();
        }

        edit_modalBackground.classList.add('hidden');
        isBeingInitialised = false;
    }

    return { modal: { OpenModal, CloseModal }, editModal: { OpenEditModal, CloseEditModal, FirstCardInitialisation } }

})();


export { DOMModal }
