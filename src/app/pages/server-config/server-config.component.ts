/* eslint-disable no-prototype-builtins */
import { Component, OnInit } from "@angular/core";
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormArray,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { MatSnackBar } from "@angular/material/snack-bar";
import { AdminService } from "src/app/services/admin.service";

const SERVER_CONFIG_SCHEMA: Record<string, any> = {
  party_name: {
    type: "string",
    required: true,
    description: "Name of your server in the public parties list.",
  },
  party_is_public: {
    type: "boolean",
    description: "Show party in the global public party list.",
  },
  password: {
    type: "string",
    nullable: true,
    description: "Optional password required to join. Leave empty for no password.",
  },
  authenticate_clients: {
    type: "boolean",
    description: "Verify V2 account info via master server.",
  },
  admins: {
    type: "array",
    description: "V2 account IDs (a-XXX) of server admins.",
  },
  enable_default_kick_voting: {
    type: "boolean",
    description: "Enable default kick-voting system.",
  },
  allow_favorites: {
    type: "boolean",
    description: "Allow clients to save this server to favorites.",
  },
  allow_punch_grab: {
    type: "boolean",
    description: "Restore classic punch-grab behavior.",
  },
  legacy_spaz_physics: {
    type: "boolean",
    description: "Use legacy spaz physics (enables old bomb-jump trick).",
  },
  public_ipv4_address: {
    type: "string",
    nullable: true,
    description: "Explicit public IPv4 address for the server list.",
  },
  public_ipv6_address: {
    type: "string",
    nullable: true,
    description: "Explicit public IPv6 address (empty string disables IPv6).",
  },
  port: {
    type: "integer",
    required: true,
    minimum: 1,
    maximum: 65535,
    description: "UDP port to host on (43210 is default for LAN tab).",
  },
  max_party_size: {
    type: "integer",
    required: true,
    minimum: 1,
    description: "Max client devices in the party.",
  },
  session_max_players_override: {
    type: "integer",
    nullable: true,
    description: "Override session max players (below 0 removes limit).",
  },
  session_type: {
    type: "string",
    required: true,
    choices: ["ffa", "teams", "coop"],
    description: "Game session mode (ignored if playlist_code is set).",
  },
  playlist_code: {
    type: "integer",
    nullable: true,
    description: "Numeric share code for a custom FFA or Teams playlist.",
  },
  playlist_shuffle: {
    type: "boolean",
    description: "Shuffle playlist games instead of playing in order.",
  },
  auto_balance_teams: {
    type: "boolean",
    description: "Keep team sizes equal in teams mode.",
  },
  coop_campaign: {
    type: "string",
    required: true,
    description: "Campaign name used in co-op session mode.",
  },
  coop_level: {
    type: "string",
    required: true,
    description: "Level name within the campaign for co-op mode.",
  },
  enable_telnet: {
    type: "boolean",
    description: "Legacy telnet option (disabled in modern builds).",
  },
  teams_series_length: {
    type: "integer",
    required: true,
    minimum: 1,
    description: "Series length in teams mode (e.g. 7 = best-of-7).",
  },
  ffa_series_length: {
    type: "integer",
    required: true,
    minimum: 1,
    description: "Points required to win in free-for-all mode.",
  },
  stats_url: {
    type: "string",
    nullable: true,
    description: "Optional custom stats webpage URL shown in server browser.",
  },
  clean_exit_minutes: {
    type: "number",
    nullable: true,
    minimum: 0,
    description: "Gracefully restart subprocess after this many minutes.",
  },
  unclean_exit_minutes: {
    type: "number",
    nullable: true,
    minimum: 0,
    description: "Force-restart subprocess after this many minutes.",
  },
  idle_exit_minutes: {
    type: "number",
    nullable: true,
    minimum: 0,
    description: "Restart subprocess after this many idle minutes.",
  },
  show_tutorial: {
    type: "boolean",
    description: "Show tutorial at the beginning of games.",
  },
  enable_queue: {
    type: "boolean",
    description: "Enable player join queue.",
  },
  protocol_version: {
    type: "integer",
    nullable: true,
    description: "Optional protocol version override.",
  },
  stress_test_players: {
    type: "integer",
    nullable: true,
    minimum: 0,
    description: "Internal stress-testing player count.",
  },
  player_rejoin_cooldown: {
    type: "number",
    required: true,
    minimum: 0,
    description: "Seconds players must wait before rejoining.",
  },
  dont_write_bytecode: {
    type: "boolean",
    description: "Disable writing Python .pyc bytecode files.",
  },
};

@Component({
  selector: "app-server-config",
  templateUrl: "./server-config.component.html",
  styleUrls: ["./server-config.component.scss"],
  standalone: false,
})
export class ServerConfigComponent implements OnInit {
  formGroup: FormGroup = this.formBuilder.group({});
  configSchema = SERVER_CONFIG_SCHEMA;
  isValid = true;
  modified = false;
  isLoading = true;
  isSaving = false;

  constructor(
    private formBuilder: FormBuilder,
    private adminService: AdminService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit() {
    this.loadConfig();
  }

  loadConfig() {
    this.isLoading = true;
    this.adminService.getConfig().subscribe({
      next: (data) => {
        this.formGroup = this.generateFormStructure(data, this.configSchema);
        this.isLoading = false;
        this.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        console.error("Config fetch error:", err);
      },
    });
  }

  generateFormStructure(
    data: any,
    schemaProps: Record<string, any> = {}
  ): FormGroup {
    const formGroup = this.formBuilder.group({});

    for (const key in data) {
      if (data.hasOwnProperty(key)) {
        const value = data[key];
        const propSchema = schemaProps[key];

        if (Array.isArray(value)) {
          const formArray = this.formBuilder.array([]);
          value.forEach((arrayItem: any) => {
            formArray.push(this.formBuilder.control(arrayItem));
          });
          formGroup.addControl(key, formArray);
        } else if (typeof value === "object" && value !== null) {
          formGroup.addControl(
            key,
            this.generateFormStructure(value, propSchema?.properties || {})
          );
        } else {
          formGroup.addControl(
            key,
            this.formBuilder.control(value, this.getValidator(value, propSchema))
          );
        }
      }
    }
    return formGroup;
  }

  getValidator(value: any, propSchema?: any): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    const choices = propSchema?.enum || propSchema?.choices;
    if (Array.isArray(choices) && choices.length > 0) {
      validators.push((control: AbstractControl): ValidationErrors | null => {
        return choices.includes(control.value)
          ? null
          : { invalidChoice: { allowed: choices } };
      });
    }

    const isRequired = propSchema?.required === true && !propSchema?.nullable;
    if (isRequired) {
      validators.push(Validators.required);
    }

    const schemaType = propSchema?.type;
    if (schemaType === "integer") {
      validators.push(Validators.pattern(/^-?\d+$/));
    } else if (schemaType === "number" || typeof value === "number") {
      validators.push(Validators.pattern(/^-?\d+(\.\d+)?$/));
    }

    if (typeof propSchema?.minimum === "number") {
      validators.push(Validators.min(propSchema.minimum));
    }
    if (typeof propSchema?.maximum === "number") {
      validators.push(Validators.max(propSchema.maximum));
    }

    return validators;
  }

  detectChanges() {
    this.formGroup.valueChanges.subscribe(() => {
      this.modified = true;
      this.isValid =
        this.findInvalidControlsRecursive(this.formGroup).length === 0;
    });
  }

  public findInvalidControlsRecursive(
    formToInvestigate: FormGroup | FormArray
  ): string[] {
    const invalidControls: string[] = [];
    const recursiveFunc = (form: FormGroup | FormArray) => {
      Object.keys(form.controls).forEach((field) => {
        const control = form.get(field);
        if (control?.invalid) invalidControls.push(field);
        if (control instanceof FormGroup) {
          recursiveFunc(control);
        } else if (control instanceof FormArray) {
          recursiveFunc(control);
        }
      });
    };
    recursiveFunc(formToInvestigate);
    return invalidControls;
  }

  onSubmit() {
    this.isSaving = true;
    const validatedConfig = this.verifyConfig(this.formGroup.value);

    this.adminService.updateConfig(validatedConfig).subscribe({
      next: () => {
        this.isSaving = false;
        this.modified = false;
        this.snackBar.open("Engine config.json updated successfully", "OK", {
          duration: 3000,
        });
      },
      error: (err) => {
        this.isSaving = false;
        this.snackBar.open(
          "Failed to update config: " + (err?.error?.message || err?.message),
          "OK",
          { duration: 4000 }
        );
      },
    });
  }

  verifyConfig(config: any) {
    const sanitized: any = { ...config };

    for (const key of Object.keys(this.configSchema)) {
      const prop = this.configSchema[key];
      if (!prop?.nullable || !(key in sanitized)) continue;

      const val = sanitized[key];
      if (val === "" || val === undefined) {
        // public_ipv6_address uses "" to explicitly disable IPv6; others use null
        sanitized[key] = key === "public_ipv6_address" ? "" : null;
      } else if (
        val !== null &&
        (prop.type === "integer" || prop.type === "number") &&
        typeof val === "string"
      ) {
        const num = Number(val);
        if (!isNaN(num)) {
          sanitized[key] = num;
        }
      }
    }

    if (sanitized["log_levels"] === "") {
      sanitized["log_levels"] = null;
    }

    if (sanitized["team_colors"] && Array.isArray(sanitized["team_colors"])) {
      sanitized["team_colors"] = sanitized["team_colors"].map(
        (teamCol: string | string[] | number[]) => {
          return typeof teamCol === "string"
            ? this.getSafeColor(teamCol.split(","))
            : this.getSafeColor(teamCol);
        }
      );
    }
    return sanitized;
  }

  getSafeColor(list: number[] | string[]) {
    if (!list || list.length !== 3) return [1, 1, 1];
    return list.map((element) => {
      const converted = Number(element);
      return isNaN(converted) ? 1 : converted;
    });
  }
}
