import {
	contentPanelListItemButtonSx,
	getContentPanelListItemRowStateSx,
	getContentPanelListItemSx,
} from '../content-panel-chrome';

describe( 'getContentPanelListItemSx', () => {
	it( 'reserves trailing space for secondary actions on the list row button', () => {
		const sx = getContentPanelListItemSx( 2 );

		expect( sx ).toEqual(
			expect.objectContaining( {
				'&& > .MuiListItemButton-root': expect.objectContaining( {
					paddingInlineEnd: 11,
				} ),
			} )
		);
	} );
} );

describe( 'getContentPanelListItemRowStateSx', () => {
	it( 'applies selected background on the list row button', () => {
		expect( getContentPanelListItemRowStateSx( true, true ) ).toEqual(
			expect.objectContaining( {
				'&&': expect.objectContaining( {
					backgroundColor: 'action.selected',
				} ),
			} )
		);
	} );
} );

describe( 'contentPanelListItemButtonSx', () => {
	it( 'keeps the default row button background transparent', () => {
		expect( contentPanelListItemButtonSx ).toEqual(
			expect.objectContaining( {
				backgroundColor: 'transparent',
			} )
		);
	} );
} );
