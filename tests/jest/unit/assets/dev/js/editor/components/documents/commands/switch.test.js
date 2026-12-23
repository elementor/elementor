describe( `$e.run( 'editor/documents/switch' )`, () => {
	let Switch, loader, showToast, run, addExitItem, load, addRequestConstant, documents;

	beforeEach( async () => {
		loader = { show: jest.fn(), hide: jest.fn() };
		showToast = jest.fn();
		addExitItem = jest.fn();
		run = jest.fn().mockResolvedValue( undefined );
		load = jest.fn().mockResolvedValue( {} );
		addRequestConstant = jest.fn();
		documents = {
			current: null,
			getCurrentId: () => 1,
			getInitialId: () => 1,
			getCurrent: () => documents.current,
		};

		global.jQuery = jest.fn( () => loader );
		global.$e = {
			run,
			modules: {
				CommandBase: class {
					requireArgument() {}
				},
			},
		};
		global.elementor = {
			documents,
			notifications: { showToast },
			createAjaxErrorMessage: () => 'Connection Lost.',
			getPanelView: () => ( { getPages: () => ( { view: { addExitItem } } ) } ),
		};
		global.elementorCommon = { ajax: { load, addRequestConstant } };

		Switch = ( await import( 'elementor-editor/components/documents/commands/switch' ) ).Switch;
	} );

	afterEach( () => {
		delete global.jQuery;
		delete global.elementor;
		delete global.elementorCommon;
	} );

	const runSwitch = ( args ) => new Switch().apply( { id: 2, setAsInitial: true, ...args } );

	const openCalls = () => run.mock.calls.filter( ( [ command ] ) => 'editor/documents/open' === command );

	it( 'closes the current document and opens the target', async () => {
		// Act.
		await runSwitch();

		// Assert.
		expect( run ).toHaveBeenNthCalledWith( 1, 'editor/documents/close', expect.objectContaining( { id: 1 } ) );
		expect( run ).toHaveBeenNthCalledWith( 2, 'editor/documents/open', expect.objectContaining( { id: 2, setAsInitial: true, showRequestError: false } ) );
		expect( loader.show ).toHaveBeenCalled();
		expect( loader.hide ).not.toHaveBeenCalled();
		expect( showToast ).not.toHaveBeenCalled();
		expect( addExitItem ).toHaveBeenCalled();
	} );

	it( 'does not request the target before the current document is closed and saved', async () => {
		// Act.
		await runSwitch();

		// Assert: fetching the target first would cache its config before "Save & Back" saves the current document.
		expect( load ).not.toHaveBeenCalled();
	} );

	it( 'throws synchronously when closing throws, like before the recovery was added', () => {
		// Arrange.
		run.mockImplementationOnce( () => {
			throw new Error( 'Sync failure' );
		} );

		// Act & Assert.
		expect( () => runSwitch() ).toThrow( 'Sync failure' );
	} );

	it( 'hides the loader when closing is canceled ("Don\'t leave")', async () => {
		// Arrange.
		documents.current = { id: 1 };
		run.mockRejectedValueOnce( 'Close document has been canceled.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Close document has been canceled.' );
		expect( loader.hide ).toHaveBeenCalled();
		expect( openCalls() ).toHaveLength( 0 );
		expect( showToast ).not.toHaveBeenCalled();
	} );

	it( 'reopens the previous document and tells the user when the target cannot open', async () => {
		// Arrange.
		run
			.mockResolvedValueOnce( undefined ) // Close.
			.mockRejectedValueOnce( 'Access denied.' ); // Open the target.

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Access denied.' );
		expect( showToast ).toHaveBeenCalledWith( expect.objectContaining( { message: expect.stringContaining( 'Trash' ) } ) );
		expect( openCalls()[ 1 ] ).toEqual( [ 'editor/documents/open', expect.objectContaining( { id: 1, setAsInitial: true } ) ] );
		expect( addExitItem ).not.toHaveBeenCalled();
	} );

	it( 'reloads the preview when the previous document is the initial one', async () => {
		// Arrange.
		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( 'Access denied.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Access denied.' );
		expect( addRequestConstant ).not.toHaveBeenCalled();
		expect( loader.hide ).not.toHaveBeenCalled(); // The preview reload hides it.
	} );

	it( 'restores the initial document and re-attaches when the previous document is embedded in it', async () => {
		// Arrange: editing a header (id 1) inside page 5, then opening a trashed page as the initial document.
		documents.getInitialId = () => 5;
		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( 'Access denied.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Access denied.' );
		expect( addRequestConstant ).toHaveBeenCalledWith( 'initial_document_id', 5 );
		expect( openCalls()[ 1 ] ).toEqual( [ 'editor/documents/open', expect.objectContaining( { id: 1, setAsInitial: false } ) ] );
		expect( loader.hide ).toHaveBeenCalled();
	} );

	it( 'reopens the previous document without the selector of the target', async () => {
		// Arrange: e.g. switching from a page to a component instance inside it.
		const selector = '[data-id="component-instance"]';

		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( 'Access denied.' );

		// Act & Assert.
		await expect( runSwitch( { selector, setAsInitial: false } ) ).rejects.toBe( 'Access denied.' );

		const [ [ , targetArgs ], [ , previousArgs ] ] = openCalls();

		expect( targetArgs.selector ).toBe( selector );
		expect( previousArgs.id ).toBe( 1 );
		expect( previousArgs.selector ).toBeUndefined();
	} );

	it( 'shows the connection error, not the Trash message, when the request itself fails', async () => {
		// Arrange.
		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( { readyState: 0 } );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toEqual( { readyState: 0 } );
		expect( showToast ).toHaveBeenCalledWith( { message: 'Connection Lost.' } );
	} );

	it( 'hides the loader when the previous document cannot be reopened either', async () => {
		// Arrange.
		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( 'Access denied.' )
			.mockRejectedValueOnce( 'Connection lost.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Access denied.' );
		expect( loader.hide ).toHaveBeenCalled();
	} );

	it( 'does not reopen the previous document when a document is already open', async () => {
		// Arrange.
		documents.current = { id: 2 };
		run
			.mockResolvedValueOnce( undefined )
			.mockRejectedValueOnce( new Error( 'Load failed' ) );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toThrow( 'Load failed' );
		expect( openCalls() ).toHaveLength( 1 );
		expect( loader.hide ).toHaveBeenCalled();
	} );

	it( 'leaves the loader alone when the switch is not the initial document', async () => {
		// Arrange.
		documents.current = { id: 1 };
		run.mockRejectedValueOnce( 'Close document has been canceled.' );

		// Act & Assert.
		await expect( runSwitch( { setAsInitial: false } ) ).rejects.toBeDefined();
		expect( loader.show ).not.toHaveBeenCalled();
		expect( loader.hide ).not.toHaveBeenCalled();
	} );
} );
