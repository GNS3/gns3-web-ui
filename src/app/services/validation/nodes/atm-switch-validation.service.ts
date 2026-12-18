import { Injectable, inject } from '@angular/core';
import { ValidationService, ValidationResult } from '../base/validation.service';

/**
 * Validation service for ATM Switch nodes
 *
 * Provides ATM-specific validation logic including:
 * - VC (Virtual Channel) mapping format: port:vpi:vci
 * - VP (Virtual Path) mapping format: port:vpi
 * - Port number validation
 * - VPI/VCI range validation
 *
 * @see https://github.com/GNS3/gns3-server/blob/master/gns3server/compute/dynamips/nodes/atm_switch.py
 */
@Injectable({
  providedIn: 'root',
})
export class AtmSwitchValidationService {
  private base = inject(ValidationService);

  /**
   * Validates source port number for ATM switch
   * Port must be a non-negative integer
   */
  readonly validateSourcePort = this.base.createIntegerValidator('Source Port', 0);

  /**
   * Validates destination port number for ATM switch
   * Port must be a non-negative integer
   */
  readonly validateDestinationPort = this.base.createIntegerValidator('Destination Port', 0);

  /**
   * Validates source VCI (Virtual Channel Identifier)
   * VCI must be a positive integer (>= 1)
   */
  readonly validateSourceVci = this.base.createIntegerValidator('Source VCI', 1);

  /**
   * Validates destination VCI (Virtual Channel Identifier)
   * VCI must be a positive integer (>= 1)
   */
  readonly validateDestinationVci = this.base.createIntegerValidator('Destination VCI', 1);

  /**
   * Validates source VPI (Virtual Path Identifier)
   * VPI must be a positive integer (>= 1)
   */
  readonly validateSourceVpi = this.base.createIntegerValidator('Source VPI', 1);

  /**
   * Validates destination VPI (Virtual Path Identifier)
   * VPI must be a positive integer (>= 1)
   */
  readonly validateDestinationVpi = this.base.createIntegerValidator('Destination VPI', 1);

  /**
   * Validates a complete mapping entry for addition
   * Checks all fields based on useVpiOnly mode
   *
   * @param sourcePort - Source port number
   * @param sourceVci - Source VCI
   * @param destinationPort - Destination port number
   * @param destinationVci - Destination VCI
   * @param sourceVpi - Source VPI (required if not useVpiOnly)
   * @param destinationVpi - Destination VPI (required if not useVpiOnly)
   * @param useVpiOnly - Whether to use VP format (true) or VC format (false)
   * @returns Validation result
   */
  validateMappingEntry(
    sourcePort: string,
    sourceVci: string,
    destinationPort: string,
    destinationVci: string,
    sourceVpi: string,
    destinationVpi: string,
    useVpiOnly: boolean
  ): ValidationResult {
    // Validate source port
    const sourcePortValid = this.validateSourcePort(sourcePort);
    if (!sourcePortValid.isValid) {
      return sourcePortValid;
    }

    // Validate source VCI
    const sourceVciValid = this.validateSourceVci(sourceVci);
    if (!sourceVciValid.isValid) {
      return sourceVciValid;
    }

    // Validate destination port
    const destPortValid = this.validateDestinationPort(destinationPort);
    if (!destPortValid.isValid) {
      return destPortValid;
    }

    // Validate destination VCI
    const destVciValid = this.validateDestinationVci(destinationVci);
    if (!destVciValid.isValid) {
      return destVciValid;
    }

    // If not using VPI only mode, validate VPI fields
    if (!useVpiOnly) {
      const sourceVpiValid = this.validateSourceVpi(sourceVpi);
      if (!sourceVpiValid.isValid) {
        return sourceVpiValid;
      }

      const destVpiValid = this.validateDestinationVpi(destinationVpi);
      if (!destVpiValid.isValid) {
        return destVpiValid;
      }
    }

    return { isValid: true };
  }

  /**
   * Validates that a mapping is unique (not already in the list)
   *
   * @param portIn - The input port mapping to check
   * @param existingMappings - Array of existing mappings
   * @returns Validation result
   */
  validateUniqueMapping(
    portIn: string,
    existingMappings: Array<{ portIn: string; portOut: string }>
  ): ValidationResult {
    const isDuplicate = existingMappings.some(
      (mapping) => mapping.portIn === portIn
    );

    if (isDuplicate) {
      return {
        isValid: false,
        errorMessage: 'This mapping already exists',
      };
    }

    return { isValid: true };
  }
}
