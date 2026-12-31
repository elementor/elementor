export class DeselectAll extends $e.modules.CommandBase {
	/**
	 * @param {Object}  [args]
	 * @param {boolean} [args.shouldKeepPanel=false] Clear the selection without re-opening the default panel page, so an
	 *                                               open panel (e.g. Site content) stays where it is.
	 */
	apply( args = {} ) {
		const { shouldKeepPanel = false } = args;

		elementor.selection.remove( [], true, { shouldUpdatePanel: ! shouldKeepPanel } );
	}
}

export default DeselectAll;
