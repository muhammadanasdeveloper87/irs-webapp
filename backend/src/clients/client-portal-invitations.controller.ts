import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';

// These two endpoints are public because the recipient does not have an account yet.
@ApiTags('Client Portal Invitations')
@Controller('client-portal-invitations')
export class ClientPortalInvitationsController {
  constructor(@Inject(ClientsService) private readonly clientsService: ClientsService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Validate a client portal password-setup link' })
  validate(@Param('token') token: string) {
    return this.clientsService.validatePortalInvitation(token);
  }

  @Post('accept')
  @ApiOperation({ summary: 'Set a client portal password and activate the client portal' })
  accept(@Body() body: Record<string, unknown>) {
    return this.clientsService.acceptPortalInvitation(body);
  }
}
