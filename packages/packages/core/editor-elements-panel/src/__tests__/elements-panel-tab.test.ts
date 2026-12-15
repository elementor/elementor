import {
	clearElementsPanelRestoreTab,
	consumeElementsPanelRestoreTab,
	setElementsPanelRestoreTab,
} from '../elements-panel-tab';

describe( 'elements panel restore tab', () => {
	it( 'should hand the restore tab out once', () => {
		// Arrange.
		setElementsPanelRestoreTab( 'my-widgets' );

		// Act & Assert.
		expect( consumeElementsPanelRestoreTab() ).toBe( 'my-widgets' );
		expect( consumeElementsPanelRestoreTab() ).toBeNull();
	} );

	it( 'should discard a pending restore tab when cleared', () => {
		// Arrange.
		setElementsPanelRestoreTab( 'my-widgets' );

		// Act.
		clearElementsPanelRestoreTab();

		// Assert.
		expect( consumeElementsPanelRestoreTab() ).toBeNull();
	} );
} );
