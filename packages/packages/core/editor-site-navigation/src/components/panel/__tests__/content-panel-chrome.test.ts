import {
	contentPanelListItemButtonSx,
	getContentPanelListItemRowStateSx,
	getContentPanelListItemSx,
	getContentPanelShellHeaderStackSx,
} from '../content-panel-chrome';

describe( 'getContentPanelShellHeaderStackSx', () => {
	it( 'offsets sidebar PanelHeader padding so trailing controls match body inset', () => {
		expect( getContentPanelShellHeaderStackSx( true ) ).toEqual(
			expect.objectContaining( {
				paddingInlineEnd: 1,
				paddingInlineStart: 0,
			} )
		);
	} );

	it( 'applies full body inset when legacy panel chrome is used', () => {
		expect( getContentPanelShellHeaderStackSx( false ) ).toEqual(
			expect.objectContaining( {
				paddingInline: 2,
				py: 1,
			} )
		);
	} );
} );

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

describe( 'getContentPanelListItemSx physical padding', () => {
	it( 'does not set a physical paddingRight that would cancel the reserved inline-end space', () => {
		const sx = getContentPanelListItemSx( 1 );

		expect( sx[ '&& > .MuiListItemButton-root' ] ).not.toHaveProperty( 'paddingRight' );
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
