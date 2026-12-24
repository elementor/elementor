<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Handed to the site provider (Elementor Pro) on `elementor/composite-widgets/register-site`.
 * Definitions registered here are marked `source: site` and must use the `elementor/site` id group.
 */
class Site_Definitions_Registrar {
	/** @var callable( array, bool, bool ): bool */
	private $register;

	public function __construct( callable $register ) {
		$this->register = $register;
	}

	/**
	 * The flags are a Core–Pro contract: a Pro that predates stages doesn't pass `$is_in_progress`, so its widgets register as published.
	 */
	public function register( array $definition, bool $is_archived = false, bool $is_in_progress = false ): bool {
		return ( $this->register )( $definition, $is_archived, $is_in_progress );
	}
}
