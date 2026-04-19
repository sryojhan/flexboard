

const Card = (function () {

    let cards = [];

    const CreateCard = function (element, creationData) {

        const id = crypto.randomUUID();

        const title = creationData.title;
        const description = creationData.description;
        const color = creationData.color;
        const attachments = creationData.attachments || [];

        const card = { element, id, title, description, color, attachments };

        cards.push(card);
        return card;
    }

    const AddAttachment = function (card, attachment) {
        if (!card.attachments) {
            card.attachments = [];
        }
        attachment.id = crypto.randomUUID();
        card.attachments.push(attachment);
    }

    const RemoveAttachment = function (card, attachmentId) {
        if (!card.attachments) return;
        const index = card.attachments.findIndex(a => a.id === attachmentId);
        if (index !== -1) {
            card.attachments.splice(index, 1);
        }
    }


    const ClearAllCards = function(){

        cards.length = 0;
    }

    
    const FindCard = function (id) {

        return cards.find((card) => card.id === id)
    }

    const RemoveCard = function(card) {

        const idx = cards.indexOf(card);
        cards.splice(idx, 1);
    }


    return {CreateCard, ClearAllCards, FindCard, RemoveCard, AddAttachment, RemoveAttachment};

})();


export { Card };



