import {
	clearElementsPanelRestoreTab,
	consumeElementsPanelRestoreTab,
	getPublishedElementsPanelTab,
	publishElementsPanelTab,
	setElementsPanelRestoreTab,
} from '../elements-panel-tab';

describe( 'elements panel tab store', () => {
	afterEach( () => {
		consumeElementsPanelRestoreTab();
		publishElementsPanelTab( 'elements' );
	} );

	it( 'should publish the current tab', () => {
		// Act.
		publishElementsPanelTab( 'my-widgets' );

		// Assert.
		expect( getPublishedElementsPanelTab() ).toBe( 'my-widgets' );
	} );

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
