import getImageResponse from './image';

describe('getImageResponse', () => {
    test.each([
        ['166', 'https://media.discordapp.net/attachments/158049091434184705/795546735594045450/unknown.png'],
        ['judgment', 'https://media.discordapp.net/attachments/837434910486691873/1008836841581072454/judgment.png'],
        ['minecraft', 'https://cdn.discordapp.com/attachments/982195734046732338/1078118698222628915/mc_chernobyl.png'],
        ['chernobyl', 'https://cdn.discordapp.com/attachments/982195734046732338/1078118698222628915/mc_chernobyl.png'],
    ])('returns the image for "%s"', (command, imageUrl) => {
        expect(getImageResponse(command)).toEqual([imageUrl]);
    });

    test('returns every matching image', () => {
        expect(getImageResponse('166 judgment minecraft')).toEqual([
            'https://media.discordapp.net/attachments/158049091434184705/795546735594045450/unknown.png',
            'https://media.discordapp.net/attachments/837434910486691873/1008836841581072454/judgment.png',
            'https://cdn.discordapp.com/attachments/982195734046732338/1078118698222628915/mc_chernobyl.png',
        ]);
    });

    test('returns no images when nothing matches', () => {
        expect(getImageResponse('hello there')).toEqual([]);
    });

    test('respects word boundaries for numeric and mc patterns', () => {
        expect(getImageResponse('1166 mcc')).toEqual([]);
    });
});
